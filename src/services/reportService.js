import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../firebase";

export const REPORT_REASONS = [
  { id: "spam", label: "Spam ou publicité" },
  { id: "harcelement", label: "Harcèlement, haine ou menaces" },
  { id: "inapproprie", label: "Contenu inapproprié ou choquant" },
  { id: "usurpation", label: "Usurpation d’identité" },
  { id: "autre", label: "Autre" },
];

// Un seul signalement par personne et par contenu : l'identifiant du document est déterministe
// et les règles Firestore interdisent la modification. Seul l'administrateur lit les signalements
// (console Firebase, collection « reports »).
export const submitReport = ({ reporterId, targetType, targetId, targetOwnerId, reason, details = "" }) => setDoc(
  doc(db, "reports", `${reporterId}_${targetType}_${targetId}`),
  {
    reporterId,
    targetType,
    targetId,
    targetOwnerId,
    reason,
    details: details.trim().slice(0, 500),
    createdAt: serverTimestamp(),
  },
);
