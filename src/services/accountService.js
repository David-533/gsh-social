import {
  collection, deleteDoc, doc, getDoc, getDocs, orderBy, query, where, writeBatch,
} from "firebase/firestore";
import {
  deleteUser, EmailAuthProvider, GoogleAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup,
} from "firebase/auth";
import { auth, db } from "../firebase";

const serialize = value => {
  if (value?.toDate) return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(serialize);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serialize(item)]));
  return value;
};

const readAll = async source => (await getDocs(source)).docs.map(item => ({ id: item.id, ...serialize(item.data()) }));

// Droit d'accès et de portabilité : tout ce que l'utilisateur peut lire de ses propres données.
export const exportUserData = async uid => {
  const profile = await getDoc(doc(db, "users", uid));
  const conversations = await readAll(query(collection(db, "conversations"), where("participants", "array-contains", uid)));
  for (const conversation of conversations) {
    conversation.messages = await readAll(query(collection(db, "conversations", conversation.id, "messages"), orderBy("createdAt", "asc")));
  }
  return {
    exportedAt: new Date().toISOString(),
    account: { uid, email: auth.currentUser?.email || null },
    profile: profile.exists() ? serialize(profile.data()) : null,
    posts: await readAll(query(collection(db, "posts"), where("authorId", "==", uid))),
    following: await readAll(collection(db, "users", uid, "following")),
    followers: await readAll(collection(db, "users", uid, "followers")),
    blocked: await readAll(collection(db, "users", uid, "blocked")),
    conversations,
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

// Droit à l'effacement. Ce qui est supprimé : profil, pseudo réservé, publications, abonnements
// et blocages, puis le compte de connexion. Ce qui peut subsister (les règles interdisent de le
// supprimer depuis l'appli) : messages envoyés, commentaires et likes laissés sur d'autres
// publications. Voir la politique de confidentialité.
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
  const [profile, posts, following, blocked, notifications, staffMessages] = await Promise.all([
    getDoc(profileRef),
    getDocs(query(collection(db, "posts"), where("authorId", "==", uid))),
    getDocs(collection(db, "users", uid, "following")),
    getDocs(collection(db, "users", uid, "blocked")),
    getDocs(collection(db, "users", uid, "notifications")),
    getDocs(collection(db, "users", uid, "staffMessages")),
  ]);

  const refs = [
    ...posts.docs.map(item => item.ref),
    ...following.docs.flatMap(item => [item.ref, doc(db, "users", item.id, "followers", uid)]),
    ...blocked.docs.map(item => item.ref),
    ...notifications.docs.map(item => item.ref),
    ...staffMessages.docs.map(item => item.ref),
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
