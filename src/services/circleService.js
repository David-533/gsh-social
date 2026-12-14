// Cercles : un cercle par animé ou manga, où l'on discute entre fans.
//   circles/{anime-21}                    fiche du cercle (titre, affiche), créée par le premier membre
//   circles/{anime-21}/members/{uid}      un document par membre
//   circles/{anime-21}/messages/{id}      les messages (un message peut être marqué « spoiler »)
//   users/{uid}/circles/{anime-21}        copie privée de « mes cercles »
import {
  collection, deleteDoc, doc, getCountFromServer, getDoc, getDocs, limit, onSnapshot,
  orderBy, query, serverTimestamp, setDoc, where, writeBatch,
} from "firebase/firestore";
import { db } from "../firebase";
import { circleIdFor } from "../utils/releases";

export const MESSAGE_MAX = 500;
const PAGE = 80;

export { circleIdFor };

export const subscribeMyCircles = (uid, onData, onError) => onSnapshot(
  query(collection(db, "users", uid, "circles"), orderBy("joinedAt", "desc")),
  snapshot => onData(snapshot.docs.map(item => ({ id: item.id, ...item.data() }))),
  onError,
);

export const countMembers = async circleId => {
  const result = await getCountFromServer(collection(db, "circles", circleId, "members"));
  return result.data().count;
};

// Les règles n'acceptent que les images AniList.
const safeCover = c => (String(c || "").startsWith("https://s4.anilist.co/") ? String(c).slice(0, 500) : "");

// Rejoint le cercle (le crée si personne n'y est encore). `media` : { kind, id, title, cover }.
export const joinCircle = async (uid, media) => {
  const circleId = circleIdFor(media.kind, media.id);
  const circleRef = doc(db, "circles", circleId);
  if (!(await getDoc(circleRef)).exists()) {
    await setDoc(circleRef, {
      kind: media.kind === "manga" ? "manga" : "anime",
      mediaId: Number(media.id),
      title: String(media.title).slice(0, 200),
      cover: safeCover(media.cover),
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
  }
  await setDoc(doc(db, "circles", circleId, "members", uid), { uid, joinedAt: serverTimestamp() });
  await setDoc(doc(db, "users", uid, "circles", circleId), {
    kind: media.kind === "manga" ? "manga" : "anime",
    mediaId: Number(media.id),
    title: String(media.title).slice(0, 200),
    cover: safeCover(media.cover),
    joinedAt: serverTimestamp(),
  });
  return circleId;
};

export const leaveCircle = async (uid, circleId) => {
  const batch = writeBatch(db);
  batch.delete(doc(db, "circles", circleId, "members", uid));
  batch.delete(doc(db, "users", uid, "circles", circleId));
  await batch.commit();
};

export const isMember = async (uid, circleId) => (await getDoc(doc(db, "circles", circleId, "members", uid))).exists();

export const getCircle = async circleId => {
  const snapshot = await getDoc(doc(db, "circles", circleId));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
};

// Les derniers messages, du plus ancien au plus récent.
export const subscribeCircleMessages = (circleId, onData, onError) => onSnapshot(
  query(collection(db, "circles", circleId, "messages"), orderBy("createdAt", "desc"), limit(PAGE)),
  snapshot => onData(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).reverse()),
  onError,
);

export const sendCircleMessage = ({ circleId, uid, name, text, spoiler }) => {
  const clean = String(text || "").trim().slice(0, MESSAGE_MAX);
  if (!clean) return Promise.reject(new Error("empty"));
  return setDoc(doc(collection(db, "circles", circleId, "messages")), {
    authorId: uid,
    authorName: String(name || "Membre").slice(0, 40),
    text: clean,
    spoiler: spoiler === true,
    createdAt: serverTimestamp(),
  });
};

export const deleteCircleMessage = (circleId, messageId) => deleteDoc(doc(db, "circles", circleId, "messages", messageId));

// Suppression du compte : le membre disparaît de ses cercles et ses messages sont effacés.
export const removeMyCircleData = async uid => {
  const mine = await getDocs(collection(db, "users", uid, "circles"));
  for (const circle of mine.docs) {
    const messages = await getDocs(query(collection(db, "circles", circle.id, "messages"), where("authorId", "==", uid)));
    const refs = [...messages.docs.map(item => item.ref), doc(db, "circles", circle.id, "members", uid), circle.ref];
    for (let index = 0; index < refs.length; index += 400) {
      const batch = writeBatch(db);
      refs.slice(index, index + 400).forEach(ref => batch.delete(ref));
      await batch.commit();
    }
  }
};
