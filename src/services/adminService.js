import { collection, deleteDoc, doc, getDoc, limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from "firebase/firestore";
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
