import { collection, deleteDoc, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { db } from "../firebase";

export const NOTIFICATION_LIMIT = 30;

const notificationRef = (recipientId, id) => doc(db, "users", recipientId, "notifications", id);

// Une notification est écrite par l'auteur de l'action dans la boîte du destinataire.
// Les règles Firestore vérifient que l'action existe vraiment (like, commentaire, abonnement, invitation).
// Un échec (déjà notifié, personne bloquée…) ne doit jamais gêner l'action elle-même.
const send = async (recipientId, actor, id, data) => {
  if (!recipientId || !actor?.uid || recipientId === actor.uid) return;
  try {
    await setDoc(notificationRef(recipientId, id), {
      actorId: actor.uid,
      actorName: String(actor.pseudo || "Un membre").slice(0, 64),
      read: false,
      createdAt: serverTimestamp(),
      ...data,
    });
  } catch {
    // notification non envoyée : sans importance pour l'action principale
  }
};

const remove = async (recipientId, actorUid, id) => {
  if (!recipientId || recipientId === actorUid) return;
  try { await deleteDoc(notificationRef(recipientId, id)); } catch { /* déjà absente */ }
};

export const notifyLike = (post, actor) => send(post.authorId, actor, `like_${post.id}_${actor.uid}`, {
  type: "like", postId: post.id, surface: post.surface === "feed" ? "feed" : "profile",
});

export const unnotifyLike = (post, actor) => remove(post.authorId, actor.uid, `like_${post.id}_${actor.uid}`);

export const notifyComment = (post, actor, commentId, text) => send(post.authorId, actor, `comment_${commentId}`, {
  type: "comment", postId: post.id, commentId, surface: post.surface === "feed" ? "feed" : "profile",
  preview: String(text || "").slice(0, 120),
});

export const notifyFollow = (targetUid, actor) => send(targetUid, actor, `follow_${actor.uid}`, { type: "follow" });

export const unnotifyFollow = (targetUid, actor) => remove(targetUid, actor.uid, `follow_${actor.uid}`);

export const notifyGroupInvite = (targetUid, actor, group) => send(targetUid, actor, `group_${group.id}`, {
  type: "group", groupId: group.id, groupName: String(group.name || "").slice(0, 40),
});

export const subscribeNotifications = (uid, callback, onError) => onSnapshot(
  query(collection(db, "users", uid, "notifications"), orderBy("createdAt", "desc"), limit(NOTIFICATION_LIMIT)),
  snapshot => callback(snapshot.docs.map(item => ({ id: item.id, ...item.data({ serverTimestamps: "estimate" }) }))),
  onError,
);

export const markNotificationRead = (uid, id) => updateDoc(notificationRef(uid, id), { read: true });

export const markAllNotificationsRead = async (uid, ids) => {
  if (!ids.length) return;
  const batch = writeBatch(db);
  ids.forEach(id => batch.update(notificationRef(uid, id), { read: true }));
  await batch.commit();
};

