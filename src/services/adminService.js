import { addDoc, collection, deleteDoc, doc, getDoc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";

// Admin = compte qui possède un document admins/{uid}, créé à la main dans la console Firebase.
// Les règles Firestore font foi : cette vérification ne sert qu'à afficher ou non le lien et la page.
const adminCache = new Map();

export const checkIsAdmin = async uid => {
  if (!uid) return false;
  if (adminCache.has(uid)) return adminCache.get(uid);
  let isAdmin = false;
  try { isAdmin = (await getDoc(doc(db, "admins", uid))).exists(); } catch { isAdmin = false; }
  adminCache.set(uid, isAdmin);
  return isAdmin;
};

const COLLECTIONS = { staff: "support", report: "reports" };
const MAX_ITEMS = 300;

const subscribeCollection = (name, callback, onError) => onSnapshot(
  query(collection(db, name), orderBy("createdAt", "desc"), limit(MAX_ITEMS)),
  snapshot => callback(snapshot.docs.map(item => ({ id: item.id, ...item.data({ serverTimestamps: "estimate" }) }))),
  onError,
);

export const subscribeSupportMessages = (callback, onError) => subscribeCollection("support", callback, onError);
export const subscribeReports = (callback, onError) => subscribeCollection("reports", callback, onError);

export const setItemStatus = (kind, id, status) => updateDoc(doc(db, COLLECTIONS[kind], id), {
  status,
  statusAt: serverTimestamp(),
});

export const deleteItem = (kind, id) => deleteDoc(doc(db, COLLECTIONS[kind], id));

// Pseudo public d'un membre (pour afficher « signalé par … »). Les profils sont lisibles par tout membre connecté.
const memberCache = new Map();
export const getMemberPseudo = async uid => {
  if (!uid) return "";
  if (memberCache.has(uid)) return memberCache.get(uid);
  let pseudo = "";
  try { pseudo = (await getDoc(doc(db, "users", uid))).data()?.pseudo || ""; } catch { pseudo = ""; }
  memberCache.set(uid, pseudo);
  return pseudo;
};

// Répond à un message du staff : la réponse apparaît dans « Mes demandes » du membre et le message passe en « traité ».
export const sendReply = async (id, text, memberUid, adminUid) => {
  await updateDoc(doc(db, "support", id), {
    reply: String(text).trim().slice(0, 1000),
    replyAt: serverTimestamp(),
    replySeen: false,
    status: "done",
    statusAt: serverTimestamp(),
  });
  // Prévient le membre dans sa cloche. Un échec ne doit pas annuler la réponse déjà envoyée.
  if (!memberUid || memberUid === adminUid) return;
  try {
    await setDoc(doc(db, "users", memberUid, "notifications", `staff_${id}`), {
      type: "staff", requestId: id, actorId: adminUid, actorName: "Le staff", read: false, createdAt: serverTimestamp(),
    });
  } catch { /* notification non envoyée */ }
};

// Message du staff à un membre (visible dans « Messages du staff » + notification dans la cloche).
// `reportId` relie le message au signalement concerné (facultatif).
export const sendStaffMessage = async (memberUid, text, adminUid, reportId = "") => {
  const data = { text: String(text).trim().slice(0, 1000), read: false, createdAt: serverTimestamp() };
  if (reportId) data.reportId = String(reportId).slice(0, 200);
  const messageRef = await addDoc(collection(db, "users", memberUid, "staffMessages"), data);
  try {
    await setDoc(doc(db, "users", memberUid, "notifications", `staffmsg_${messageRef.id}`), {
      type: "staffmsg", requestId: messageRef.id, actorId: adminUid, actorName: "Le staff", read: false, createdAt: serverTimestamp(),
    });
  } catch { /* notification non envoyée : le message reste lisible dans « Messages du staff » */ }
};

// Note sur le signalement qu'on a prévenu la personne qui signale (`reporter`) ou la personne signalée (`target`).
export const markReportNotified = (reportId, who, status = "done") => updateDoc(doc(db, "reports", reportId), {
  [who === "reporter" ? "reporterNotified" : "targetNotified"]: true,
  status,
  statusAt: serverTimestamp(),
});

// Où ouvrir une publication signalée : le fil de la communauté ou le profil de son auteur. `null` si elle n'existe plus.
export const resolvePostLink = async (postId, ownerId) => {
  try {
    const snapshot = await getDoc(doc(db, "posts", postId));
    if (!snapshot.exists()) return null;
    const post = snapshot.data();
    return post.surface === "feed" ? `/communaute?post=${encodeURIComponent(postId)}` : `/profil/${post.authorId || ownerId}?post=${encodeURIComponent(postId)}`;
  } catch { return null; }
};
