import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { announcementDocs } from "../data/announcementState";
import { DELETED } from "../utils/announcements";

const announcementsRef = () => collection(db, "announcements");
const fields = ({ title, text, color, endsAt = "" }, live) => ({ title, text, color, endsAt, live, createdAt: serverTimestamp() });

export const subscribeAnnouncements = (callback, onError) => onSnapshot(
  announcementsRef(),
  snapshot => callback(snapshot.docs.map(item => ({ id: item.id, ...item.data({ serverTimestamps: "estimate" }) }))),
  onError,
);

// Bandeau des membres. Si la lecture échoue, le message de bienvenue reste affiché.
export const watchAnnouncements = () => subscribeAnnouncements(
  list => { announcementDocs.value = list; },
  error => { console.error("Announcements error", error); announcementDocs.value = []; },
);

// Une seule annonce en ligne à la fois : on arrête les autres dans la même écriture.
const stopOthers = (batch, list, keepId) => list
  .filter(item => item.id !== keepId && item.live && !item.builtIn)
  .forEach(item => batch.update(doc(db, "announcements", item.id), { live: false }));
const stopWelcome = (batch, list) => {
  const welcome = list.find(item => item.builtIn);
  if (welcome?.live) batch.set(doc(db, "announcements", welcome.id), fields(welcome, false));
};

export async function publishAnnouncement(announcement, list) {
  const batch = writeBatch(db);
  stopOthers(batch, list);
  stopWelcome(batch, list);
  batch.set(doc(announcementsRef()), fields(announcement, true));
  await batch.commit();
}

export async function setAnnouncementLive(item, live, list) {
  const batch = writeBatch(db);
  if (live) {
    stopOthers(batch, list, item.id);
    if (!item.builtIn) stopWelcome(batch, list);
  }
  // Remise en ligne : une date de fin déjà passée est effacée.
  batch.set(doc(db, "announcements", item.id), fields({ ...item, endsAt: live ? "" : item.endsAt }, live));
  await batch.commit();
}

export const deleteAnnouncement = item => item.builtIn
  ? setDoc(doc(db, "announcements", item.id), fields({ ...item, endsAt: DELETED }, false))
  : deleteDoc(doc(db, "announcements", item.id));
