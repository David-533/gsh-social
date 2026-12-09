import { Timestamp, addDoc, arrayRemove, arrayUnion, collection, deleteDoc, deleteField, doc, getDocs, limit, limitToLast, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { ensureEmailVerified } from "./emailVerification";
import { uploadPhoto } from "./cloudinary";
import { getMessageMember } from "./messageService";
import { notifyGroupInvite } from "./notificationService";
import { outgoingMessagePreview } from "../utils/messagePolicy";

export const GROUP_MAX_MEMBERS = 20;
export const GROUP_NAME_MAX = 40;
export const GROUP_DELETE_MIN_HOURS = 24;
export const GROUP_DELETE_MAX_DAYS = 30;

const millis = value => value?.toMillis?.() || 0;
const activityOf = group => millis(group.lastMessageAt) || millis(group.updatedAt) || millis(group.createdAt);

// Mes groupes (je suis membre) + mes invitations en attente, avec la date de dernière lecture de chaque groupe.
export const subscribeGroups = (uid, callback, onError) => {
  let groups = [];
  let invites = [];
  const reads = new Map();
  const readStops = new Map();

  const publish = () => callback({
    groups: groups
      .map(group => ({ ...group, unread: Boolean(group.lastMessageAt) && group.lastSenderId !== uid && millis(group.lastMessageAt) > millis(reads.get(group.id)) }))
      .sort((left, right) => activityOf(right) - activityOf(left)),
    invites: invites.sort((left, right) => millis(right.updatedAt) - millis(left.updatedAt)),
  });

  const stopGroups = onSnapshot(query(collection(db, "groups"), where("memberIds", "array-contains", uid)), snapshot => {
    groups = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    const ids = new Set(groups.map(group => group.id));
    for (const [id, stop] of readStops) {
      if (ids.has(id)) continue;
      stop();
      readStops.delete(id);
      reads.delete(id);
    }
    groups.forEach(group => {
      if (readStops.has(group.id)) return;
      readStops.set(group.id, onSnapshot(doc(db, "groups", group.id, "reads", uid), readSnapshot => {
        reads.set(group.id, readSnapshot.data()?.lastReadAt || null);
        publish();
      }, onError));
    });
    publish();
  }, onError);

  const stopInvites = onSnapshot(query(collection(db, "groups"), where("invitedIds", "array-contains", uid)), snapshot => {
    invites = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    publish();
  }, onError);

  return () => {
    stopGroups();
    stopInvites();
    readStops.forEach(stop => stop());
    readStops.clear();
  };
};

export const subscribeGroupMessages = (groupId, callback, onError, count = 100) => onSnapshot(
  query(collection(db, "groups", groupId, "messages"), orderBy("createdAt", "asc"), limitToLast(count)),
  snapshot => callback(snapshot.docs.map(message => ({ id: message.id, ...message.data() }))),
  onError,
);

export const markGroupRead = (groupId, uid) => setDoc(
  doc(db, "groups", groupId, "reads", uid),
  { lastReadAt: serverTimestamp() },
  { merge: true },
);

// Personnes que je suis et qui me suivent aussi : les seules qu'on peut inviter.
export const getMutualFollowers = async uid => {
  const [following, followers] = await Promise.all([
    getDocs(collection(db, "users", uid, "following")),
    getDocs(collection(db, "users", uid, "followers")),
  ]);
  const followerIds = new Set(followers.docs.map(item => item.id));
  const ids = following.docs.map(item => item.id).filter(id => followerIds.has(id));
  const members = await Promise.all(ids.map(id => getMessageMember(id).catch(() => null)));
  return members.filter(Boolean).sort((left, right) => (left.pseudo || "").localeCompare(right.pseudo || "", "fr"));
};

// `notify` ({ actor: { uid, pseudo }, group: { id, name } }) prévient la personne invitée (cloche).
export const inviteToGroup = async (groupId, targetUid, notify = null) => {
  await updateDoc(doc(db, "groups", groupId), {
    invitedIds: arrayUnion(targetUid),
    updatedAt: serverTimestamp(),
  });
  if (notify) await notifyGroupInvite(targetUid, notify.actor, notify.group);
};

// Crée le groupe puis invite une personne à la fois (chaque invitation est vérifiée par les règles).
export const createGroup = async (uid, name, inviteeIds, photoFile = null, actorPseudo = "") => {
  await ensureEmailVerified();
  const cleanName = name.trim();
  if (!cleanName || cleanName.length > GROUP_NAME_MAX || inviteeIds.length > GROUP_MAX_MEMBERS - 1) throw new Error("invalid-group");
  if (photoFile && !photoFile.type?.startsWith("image/")) throw new Error("invalid-image");
  const photo = photoFile ? await uploadPhoto(photoFile, { maxSide: 320, maxLength: 60000, quality: 0.8 }) : "";
  const reference = await addDoc(collection(db, "groups"), {
    name: cleanName,
    ...(photo ? { photo } : {}),
    ownerId: uid,
    memberIds: [uid],
    invitedIds: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  let failed = 0;
  for (const targetUid of inviteeIds) {
    try {
      await inviteToGroup(reference.id, targetUid, { actor: { uid, pseudo: actorPseudo }, group: { id: reference.id, name: cleanName } });
    } catch { failed += 1; }
  }
  await markGroupRead(reference.id, uid).catch(() => {});
  return { id: reference.id, failed };
};

export const respondToGroupInvite = async (groupId, uid, accept) => {
  await updateDoc(doc(db, "groups", groupId), {
    ...(accept ? { memberIds: arrayUnion(uid) } : {}),
    invitedIds: arrayRemove(uid),
    updatedAt: serverTimestamp(),
  });
  if (accept) await markGroupRead(groupId, uid).catch(() => {});
};

export const leaveGroup = (groupId, uid) => updateDoc(doc(db, "groups", groupId), {
  memberIds: arrayRemove(uid),
  updatedAt: serverTimestamp(),
});

// Administrateur : retire un membre ou annule une invitation.
export const removeFromGroup = (groupId, targetUid, pending) => updateDoc(doc(db, "groups", groupId), {
  [pending ? "invitedIds" : "memberIds"]: arrayRemove(targetUid),
  updatedAt: serverTimestamp(),
});

export const sendGroupMessage = async (groupId, uid, text, imageFile = null) => {
  await ensureEmailVerified();
  const message = text.trim();
  if ((!message && !imageFile) || message.length > 2000) throw new Error("invalid-message");
  if (imageFile && !imageFile.type?.startsWith("image/")) throw new Error("invalid-image");
  const image = imageFile ? await uploadPhoto(imageFile, { maxSide: 1600, maxLength: 420000, quality: 0.86 }) : "";
  const batch = writeBatch(db);
  batch.set(doc(collection(db, "groups", groupId, "messages")), {
    senderId: uid,
    text: message,
    ...(image ? { image } : {}),
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, "groups", groupId, "reads", uid), { lastReadAt: serverTimestamp() }, { merge: true });
  batch.update(doc(db, "groups", groupId), {
    lastMessage: outgoingMessagePreview(message, Boolean(image)),
    lastMessageAt: serverTimestamp(),
    lastSenderId: uid,
  });
  await batch.commit();
};

// Le créateur renomme le groupe (les règles vérifient que c'est bien lui).
export const renameGroup = (groupId, name) => {
  const cleanName = name.trim();
  if (!cleanName || cleanName.length > GROUP_NAME_MAX) throw new Error("invalid-group");
  return updateDoc(doc(db, "groups", groupId), { name: cleanName, updatedAt: serverTimestamp() });
};

// Le créateur change la photo du groupe (ou la retire : l'icône par défaut revient).
export const updateGroupPhoto = async (groupId, photoFile) => {
  if (!photoFile?.type?.startsWith("image/")) throw new Error("invalid-image");
  const photo = await uploadPhoto(photoFile, { maxSide: 320, maxLength: 60000, quality: 0.8 });
  await updateDoc(doc(db, "groups", groupId), { photo, updatedAt: serverTimestamp() });
};

export const removeGroupPhoto = groupId => updateDoc(doc(db, "groups", groupId), { photo: deleteField(), updatedAt: serverTimestamp() });

// Le créateur prévient les membres en fixant la date de suppression (entre 24 h et 30 jours). Il peut la
// changer ou l'annuler ; rien n'est supprimé tout seul.
export const scheduleGroupDeletion = (groupId, atMillis) => {
  const now = Date.now();
  if (!Number.isFinite(atMillis) || atMillis < now + GROUP_DELETE_MIN_HOURS * 3600e3 - 60e3 || atMillis > now + GROUP_DELETE_MAX_DAYS * 86400e3) throw new Error("invalid-date");
  return updateDoc(doc(db, "groups", groupId), { deleteAt: Timestamp.fromMillis(atMillis), updatedAt: serverTimestamp() });
};

export const cancelGroupDeletion = groupId => updateDoc(doc(db, "groups", groupId), {
  deleteAt: deleteField(),
  updatedAt: serverTimestamp(),
});

// Réservé au créateur et possible seulement une fois le délai écoulé (les règles le vérifient) :
// supprime les messages par paquets, puis le groupe.
export const deleteGroup = async groupId => {
  const messages = collection(db, "groups", groupId, "messages");
  for (;;) {
    const snapshot = await getDocs(query(messages, limit(400)));
    if (snapshot.empty) break;
    const batch = writeBatch(db);
    snapshot.docs.forEach(item => batch.delete(item.ref));
    await batch.commit();
  }
  await deleteDoc(doc(db, "groups", groupId));
};
