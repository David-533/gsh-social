import { collection, doc, serverTimestamp, writeBatch } from "firebase/firestore";
import { auth, db } from "../firebase";

export const SUPPORT_MESSAGE_MIN = 10;
export const SUPPORT_MESSAGE_MAX = 1000;
export const SUPPORT_CATEGORIES = ["bug", "question", "report", "other"];

// Envoie un message au staff. Le délai minimum entre deux messages (60 s) est imposé par les règles
// Firestore via le document `supportMeta/{uid}`, écrit dans le même lot que le message.
export const sendSupportMessage = async ({ category, message, pseudo }) => {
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
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    if (error?.code === "permission-denied") throw new Error("Tu as envoyé un message il y a moins d’une minute. Patiente un instant avant d’en écrire un autre.");
    throw new Error("Impossible d’envoyer ton message. Vérifie ta connexion et réessaie.");
  }
};
