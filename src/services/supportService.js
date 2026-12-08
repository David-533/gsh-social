import { collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc, where, writeBatch } from "firebase/firestore";
import { auth, db } from "../firebase";

export const SUPPORT_MESSAGE_MIN = 10;
export const SUPPORT_MESSAGE_MAX = 1000;
export const SUPPORT_CATEGORIES = ["bug", "question", "report", "other"];

// Envoie un message au staff. Le délai minimum entre deux messages (60 s) est imposé par les règles
// Firestore via le document `supportMeta/{uid}`, écrit dans le même lot que le message.
export const sendSupportMessage = async ({ category, message, pseudo, aboutPseudo = "" }) => {
  const user = auth.currentUser;
  if (!user) throw new Error("Reconnecte-toi pour contacter le staff.");
  const text = String(message || "").trim();
  if (!SUPPORT_CATEGORIES.includes(category) || text.length < SUPPORT_MESSAGE_MIN || text.length > SUPPORT_MESSAGE_MAX) {
    throw new Error("Ton message est trop court ou trop long.");
  }
  const batch = writeBatch(db);
  batch.set(doc(db, "supportMeta", user.uid), { lastAt: serverTimestamp() });
  batch.set(doc(collection(db, "support")), {
    uid: user.uid,
    pseudo: String(pseudo || "").slice(0, 40),
    email: String(user.email || "").slice(0, 254),
    category,
    message: text,
    ...(String(aboutPseudo || "").trim() ? { aboutPseudo: String(aboutPseudo).trim().slice(0, 40) } : {}),
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    if (error?.code === "permission-denied") throw new Error("Tu as envoyé un message il y a moins d’une minute. Patiente un instant avant d’en écrire un autre.");
    throw new Error("Impossible d’envoyer ton message. Vérifie ta connexion et réessaie.");
  }
};

// Demandes du membre connecté et réponses du staff (« Mes demandes »).
export const subscribeMyRequests = (uid, callback, onError) => onSnapshot(
  query(collection(db, "support"), where("uid", "==", uid), limit(50)),
  snapshot => {
    const requests = snapshot.docs.map(item => ({ id: item.id, ...item.data({ serverTimestamps: "estimate" }) }));
    const time = value => (value?.toMillis ? value.toMillis() : 0);
    callback(requests.sort((a, b) => time(b.createdAt) - time(a.createdAt)));
  },
  onError,
);

// Messages envoyés par le staff au membre (merci après un signalement, avertissement…).
export const subscribeStaffMessages = (uid, callback, onError) => onSnapshot(
  query(collection(db, "users", uid, "staffMessages"), orderBy("createdAt", "desc"), limit(50)),
  snapshot => callback(snapshot.docs.map(item => ({ id: item.id, ...item.data({ serverTimestamps: "estimate" }) }))),
  onError,
);

export const markStaffMessageRead = (uid, id) => updateDoc(doc(db, "users", uid, "staffMessages", id), { read: true });

export const markReplySeen = id => updateDoc(doc(db, "support", id), { replySeen: true });

// Sanction en cours sur le compte connecté (suspension ou bannissement), ou `null`.
export const subscribeMySanction = (uid, callback) => onSnapshot(
  doc(db, "sanctions", uid),
  snapshot => callback(snapshot.exists() ? snapshot.data() : null),
  () => callback(null),
);
