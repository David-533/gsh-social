import { doc, onSnapshot, serverTimestamp, setDoc, Timestamp, updateDoc } from "firebase/firestore";
import { db } from "../firebase";
import { maintenanceDoc, maintenanceNow } from "../data/maintenanceState";
import { cleanMinutes } from "../utils/maintenance";

const maintenanceRef = () => doc(db, "settings", "maintenance");
let stop = null;
let timer = null;
let watchers = 0;

// Écoute partagée : la mise en page et l'espace admin l'utilisent. En cas d'erreur de lecture, l'appli reste ouverte.
export function watchMaintenance() {
  watchers += 1;
  if (!stop) {
    stop = onSnapshot(maintenanceRef(),
      snapshot => { maintenanceNow.value = Date.now(); maintenanceDoc.value = snapshot.data({ serverTimestamps: "estimate" }) || null; },
      error => { console.error("Maintenance error", error); maintenanceDoc.value = null; });
    timer = setInterval(() => { maintenanceNow.value = Date.now(); }, 1000);
  }
  return () => {
    watchers -= 1;
    if (watchers > 0) return;
    stop?.();
    clearInterval(timer);
    stop = null;
    timer = null;
  };
}

// delayMin = 0 : coupure immédiate.
export const startMaintenance = ({ delayMin, durationMin, message }) => setDoc(maintenanceRef(), {
  active: true,
  startsAt: delayMin ? Timestamp.fromMillis(Date.now() + cleanMinutes(delayMin) * 60000) : serverTimestamp(),
  durationMin: cleanMinutes(durationMin),
  message,
  updatedAt: serverTimestamp(),
});

export const stopMaintenance = () => setDoc(maintenanceRef(), {
  active: false,
  startsAt: serverTimestamp(),
  durationMin: 0,
  message: "",
  updatedAt: serverTimestamp(),
});

// Modifie une maintenance en cours (message, durée, et délai si le compte à rebours tourne encore).
export const updateMaintenance = ({ message, durationMin, delayMin }) => updateDoc(maintenanceRef(), {
  message,
  ...(durationMin === undefined ? {} : { durationMin: cleanMinutes(durationMin) }),
  ...(delayMin ? { startsAt: Timestamp.fromMillis(Date.now() + cleanMinutes(delayMin) * 60000) } : {}),
  updatedAt: serverTimestamp(),
});
