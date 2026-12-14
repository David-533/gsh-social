import {
  arrayRemove, collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, orderBy, query, serverTimestamp, updateDoc, where, writeBatch,
} from "firebase/firestore";
import {
  deleteUser, EmailAuthProvider, GoogleAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup,
} from "firebase/auth";
import { auth, db } from "../firebase";
import { removeMyCircleData } from "./circleService";

const serialize = value => {
  if (value?.toDate) return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(serialize);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serialize(item)]));
  return value;
};

const readAll = async source => (await getDocs(source)).docs.map(item => ({ id: item.id, ...serialize(item.data()) }));

const withPost = snapshot => snapshot.docs.map(item => ({ id: item.id, postId: item.ref.parent.parent.id, ...serialize(item.data()) }));
const mine = (name, field, uid) => getDocs(query(collectionGroup(db, name), where(field, "==", uid)));
const myGroups = (field, uid) => getDocs(query(collection(db, "groups"), where(field, "array-contains", uid)));

// Droit d'accès et de portabilité : tout ce que l'utilisateur peut lire de ses propres données.
// Les signalements qu'il a envoyés et l'historique de modération ne sont lisibles que par le staff.
export const exportUserData = async uid => {
  const profile = await getDoc(doc(db, "users", uid));
  const conversations = await readAll(query(collection(db, "conversations"), where("participants", "array-contains", uid)));
  for (const conversation of conversations) {
    conversation.messages = await readAll(query(collection(db, "conversations", conversation.id, "messages"), orderBy("createdAt", "asc")));
  }
  const groups = (await myGroups("memberIds", uid)).docs.map(item => ({ id: item.id, name: item.data().name }));
  for (const group of groups) {
    group.myMessages = await readAll(query(collection(db, "groups", group.id, "messages"), where("senderId", "==", uid)));
  }
  const sanction = await getDoc(doc(db, "sanctions", uid));
  return {
    exportedAt: new Date().toISOString(),
    account: { uid, email: auth.currentUser?.email || null },
    profile: profile.exists() ? serialize(profile.data()) : null,
    posts: await readAll(query(collection(db, "posts"), where("authorId", "==", uid))),
    comments: withPost(await mine("comments", "authorId", uid)),
    likes: withPost(await mine("likes", "uid", uid)),
    views: withPost(await mine("views", "uid", uid)),
    following: await readAll(collection(db, "users", uid, "following")),
    followers: await readAll(collection(db, "users", uid, "followers")),
    blocked: await readAll(collection(db, "users", uid, "blocked")),
    notifications: await readAll(collection(db, "users", uid, "notifications")),
    staffRequests: await readAll(query(collection(db, "support"), where("uid", "==", uid))),
    staffMessages: await readAll(collection(db, "users", uid, "staffMessages")),
    sanction: sanction.exists() ? serialize(sanction.data()) : null,
    conversations,
    groups,
  };
};

export const downloadJson = (data, filename) => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

const usernameKey = value => encodeURIComponent(value.trim().toLocaleLowerCase("fr-FR"));

// Une notification déjà absente ne doit pas bloquer la suppression du compte.
const removeNotification = (recipient, id) => deleteDoc(doc(db, "users", recipient, "notifications", id)).catch(() => {});

// Retire des boîtes des autres les alertes qui portent le pseudo du compte supprimé.
const removeSentNotifications = async (uid, following, likes, comments) => {
  const authors = new Map();
  const authorOf = postId => {
    if (!authors.has(postId)) {
      authors.set(postId, getDoc(doc(db, "posts", postId)).then(post => post.data()?.authorId || "").catch(() => ""));
    }
    return authors.get(postId);
  };
  const forPost = async (item, id) => {
    const author = await authorOf(item.ref.parent.parent.id);
    if (author && author !== uid) await removeNotification(author, id);
  };
  await Promise.all([
    ...following.docs.map(item => removeNotification(item.id, `follow_${uid}`)),
    ...likes.docs.map(item => forPost(item, `like_${item.ref.parent.parent.id}_${uid}`)),
    ...comments.docs.map(item => forPost(item, `comment_${item.id}`)),
  ]);
};

// Quitte les groupes et refuse les invitations. Un groupe dont on est le seul membre est supprimé ;
// un groupe créé par le compte et qui a d'autres membres reste, pour eux.
const leaveAllGroups = async uid => {
  for (const group of (await myGroups("memberIds", uid)).docs) {
    const { ownerId, memberIds } = group.data();
    if (ownerId !== uid) {
      await updateDoc(group.ref, { memberIds: arrayRemove(uid), updatedAt: serverTimestamp() });
    } else if (memberIds.length === 1) {
      const messages = await getDocs(collection(db, "groups", group.id, "messages"));
      for (const message of messages.docs) await deleteDoc(message.ref);
      await deleteDoc(group.ref);
    }
  }
  for (const group of (await myGroups("invitedIds", uid)).docs) {
    await updateDoc(group.ref, { invitedIds: arrayRemove(uid), updatedAt: serverTimestamp() });
  }
};

// Droit à l'effacement. Ce qui est supprimé : profil, pseudo réservé, publications, commentaires,
// « J'aime », vues, abonnements dans les deux sens, blocages, notifications, messages au staff,
// présence dans les groupes, puis le compte de connexion. Ce qui subsiste : les messages envoyés à
// d'autres membres, les signalements, l'historique de modération et les fichiers chez Cloudinary.
// Voir la politique de confidentialité.
export const deleteAccount = async ({ password } = {}) => {
  const user = auth.currentUser;
  if (!user) throw new Error("not-signed-in");

  // Suppression sensible : on redemande l'identité avant de toucher aux données.
  if (user.providerData.some(provider => provider.providerId === "password")) {
    if (!password) throw Object.assign(new Error("password-required"), { code: "app/password-required" });
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  } else {
    await reauthenticateWithPopup(user, new GoogleAuthProvider());
  }

  const uid = user.uid;
  const profileRef = doc(db, "users", uid);
  const [profile, posts, comments, likes, views, following, followers, blocked, notifications, staffMessages, requests, sanction] = await Promise.all([
    getDoc(profileRef),
    getDocs(query(collection(db, "posts"), where("authorId", "==", uid))),
    mine("comments", "authorId", uid),
    mine("likes", "uid", uid),
    mine("views", "uid", uid),
    getDocs(collection(db, "users", uid, "following")),
    getDocs(collection(db, "users", uid, "followers")),
    getDocs(collection(db, "users", uid, "blocked")),
    getDocs(collection(db, "users", uid, "notifications")),
    getDocs(collection(db, "users", uid, "staffMessages")),
    getDocs(query(collection(db, "support"), where("uid", "==", uid))),
    getDoc(doc(db, "sanctions", uid)),
  ]);

  await removeSentNotifications(uid, following, likes, comments);
  await leaveAllGroups(uid);
  await removeMyCircleData(uid);

  // Pendant une sanction, les messages au staff sont gardés (les règles refusent de les effacer).
  const penalty = sanction.data();
  const sanctioned = Boolean(penalty) && (penalty.kind === "banned" || penalty.until?.toMillis() > Date.now());

  const refs = [
    ...[posts, comments, likes, views, blocked, notifications, staffMessages].flatMap(snapshot => snapshot.docs.map(item => item.ref)),
    ...(sanctioned ? [] : requests.docs.map(item => item.ref)),
    ...following.docs.flatMap(item => [item.ref, doc(db, "users", item.id, "followers", uid)]),
    ...followers.docs.flatMap(item => [item.ref, doc(db, "users", item.id, "following", uid)]),
  ];
  if (profile.exists() && profile.data().pseudo) {
    const reservationRef = doc(db, "usernameReservations", usernameKey(profile.data().pseudo));
    const reservation = await getDoc(reservationRef);
    if (reservation.exists() && reservation.data().uid === uid) refs.push(reservationRef);
  }

  for (let index = 0; index < refs.length; index += 400) {
    const batch = writeBatch(db);
    refs.slice(index, index + 400).forEach(ref => batch.delete(ref));
    await batch.commit();
  }
  await deleteDoc(profileRef);
  await deleteUser(user);
};

export const clearLocalAccountData = uid => {
  try {
    const prefixes = [`sio:${uid}:`, `sio:media-interactions:${uid}:`];
    Object.keys(localStorage)
      .filter(key => prefixes.some(prefix => key.startsWith(prefix)))
      .forEach(key => localStorage.removeItem(key));
    localStorage.removeItem("user");
    localStorage.removeItem("isLogged");
  } catch {
    // stockage indisponible : rien à nettoyer
  }
};
