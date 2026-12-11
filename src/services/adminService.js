import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, limit, Timestamp, where, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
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

// Comptes du staff, pour ne pas les proposer aux membres. Si la lecture est refusée, personne n’est masqué.
let staffIds;
export const getStaffIds = () => {
  staffIds ??= getDocs(collection(db, "admins"))
    .then(snapshot => new Set(snapshot.docs.map(item => item.id)))
    .catch(() => { staffIds = undefined; return new Set(); });
  return staffIds;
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

// Répond à un message du staff : la réponse apparaît dans « Mes échanges avec le staff » du membre. Le cas passe en `status` (« traité » par défaut ;
// « progress » pour un bug, qui reste en cours jusqu'à ce que le membre soit prévenu de la correction).
export const sendReply = async (id, text, memberUid, adminUid, status = "done") => {
  await updateDoc(doc(db, "support", id), {
    reply: String(text).trim().slice(0, 1000),
    replyAt: serverTimestamp(),
    replySeen: false,
    status,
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

// Dernier message du staff dans le cas (support/{id}) : « c'est corrigé » ou réponse à la réponse du membre. Il reste dans la conversation du membre
// (pas de message séparé), le remet « non lu » avec une notification, et ferme le cas. Une seule fois par cas.
export const sendFollowUp = async (id, text, memberUid, adminUid) => {
  await updateDoc(doc(db, "support", id), {
    followUp: String(text).trim().slice(0, 1000),
    followUpAt: serverTimestamp(),
    replySeen: false,
    status: "done",
    statusAt: serverTimestamp(),
  });
  if (!memberUid || memberUid === adminUid) return;
  // La notification de la réponse existe déjà : on la retire (l'admin en est l'auteur) puis on la recrée « non lue ».
  const notification = doc(db, "users", memberUid, "notifications", `staff_${id}`);
  try { await deleteDoc(notification); } catch { /* elle n'existait pas */ }
  try {
    await setDoc(notification, { type: "staff", requestId: id, actorId: adminUid, actorName: "Le staff", read: false, createdAt: serverTimestamp() });
  } catch { /* notification non envoyée : le message reste dans la conversation */ }
};

// Demande d'informations supplémentaires : le message s'ajoute à la conversation du membre (champ `more`), le cas reste « En cours »
// et le membre peut répondre une fois. `previous` : les messages déjà échangés ({ from, text, at }).
export const sendAskMore = async (id, text, memberUid, adminUid, previous = []) => {
  const kept = previous.map(({ from, text: t, at }) => ({ from, text: t, at }));
  await updateDoc(doc(db, "support", id), {
    more: [...kept, { from: "staff", text: String(text).trim().slice(0, 1000), at: Date.now() }],
    replySeen: false,
    status: "progress",
    statusAt: serverTimestamp(),
  });
  if (!memberUid || memberUid === adminUid) return;
  const notification = doc(db, "users", memberUid, "notifications", `staff_${id}`);
  try { await deleteDoc(notification); } catch { /* elle n'existait pas */ }
  try {
    await setDoc(notification, { type: "staff", requestId: id, actorId: adminUid, actorName: "Le staff", read: false, createdAt: serverTimestamp() });
  } catch { /* notification non envoyée : le message reste dans la conversation */ }
};

// Message du staff à un membre (visible dans « Messages du staff » + notification dans la cloche).
// `reportId` relie le message au signalement concerné (facultatif).
// `kind` : "warn", "suspend", "ban" ou "lift" pour un message de sanction (classé dans l'onglet Sanctions du membre).
export const sendStaffMessage = async (memberUid, text, adminUid, reportId = "", kind = "") => {
  const data = { text: String(text).trim().slice(0, 1000), read: false, createdAt: serverTimestamp() };
  if (kind) data.kind = kind;
  if (reportId) data.reportId = String(reportId).slice(0, 200);
  const messageRef = await addDoc(collection(db, "users", memberUid, "staffMessages"), data);
  try {
    await setDoc(doc(db, "users", memberUid, "notifications", `staffmsg_${messageRef.id}`), {
      type: "staffmsg", requestId: messageRef.id, actorId: adminUid, actorName: "Le staff", read: false, createdAt: serverTimestamp(),
    });
  } catch { /* notification non envoyée : le message reste lisible dans « Messages du staff » */ }
  return messageRef.id;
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

// ---- Sanctions -------------------------------------------------------------------------
export const SANCTION_DURATIONS = { "24 heures": 24 * 3600 * 1000, "7 jours": 7 * 24 * 3600 * 1000, "30 jours": 30 * 24 * 3600 * 1000 };
const usernameKey = value => encodeURIComponent(value.trim().toLocaleLowerCase("fr-FR"));

// Retrouve un membre à partir de son pseudo (le pseudo est réservé dans usernameReservations). `null` si introuvable.
export const findMemberByPseudo = async pseudo => {
  const value = String(pseudo || "").trim();
  if (value.length < 3) return null;
  try {
    const reservation = await getDoc(doc(db, "usernameReservations", usernameKey(value)));
    const uid = reservation.data()?.uid;
    if (!uid) return null;
    const member = await getDoc(doc(db, "users", uid));
    return member.exists() ? { uid, pseudo: member.data().pseudo || value } : null;
  } catch { return null; }
};

export const subscribeSanction = (uid, callback) => onSnapshot(
  doc(db, "sanctions", uid),
  snapshot => callback(snapshot.exists() ? snapshot.data() : null),
  () => callback(null),
);

// Clés des cas (« report:abc ») sur lesquels une décision a déjà été prise (classé sans suite, avertissement, suspension, bannissement).
export const subscribeDecidedCases = (callback, onError) => onSnapshot(
  query(collection(db, "moderationLog"), orderBy("createdAt", "desc"), limit(500)),
  // 2e valeur : les membres déjà avertis, suspendus ou bannis, pour qu’ils aient leur fiche dans « Historiques ».
  snapshot => {
    const entries = snapshot.docs.map(item => item.data());
    callback(
      new Set(entries.filter(entry => ["dismiss", "warn", "suspend", "ban"].includes(entry.kind) && entry.itemKey).map(entry => entry.itemKey)),
      [...new Set(entries.filter(entry => ["warn", "suspend", "ban"].includes(entry.kind)).map(entry => entry.uid))],
    );
  },
  onError,
);

export const getModerationHistory = async uid => {
  try {
    const snapshot = await getDocs(query(collection(db, "moderationLog"), where("uid", "==", uid), limit(30)));
    const time = value => (value?.toMillis ? value.toMillis() : 0);
    return snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a, b) => time(b.createdAt) - time(a.createdAt));
  } catch { return []; }
};

const logDecision = (uid, kind, reason, itemKey, adminId, extra = {}) => addDoc(collection(db, "moderationLog"), {
  uid, kind, reason: String(reason || "").slice(0, 500), itemKey: String(itemKey || "").slice(0, 200), adminId, ...extra, createdAt: serverTimestamp(),
});

const sanctionMessage = (kind, duration, reason) => {
  if (kind === "warn") return `Le staff t’écrit au sujet d’un comportement qui nous a été signalé : ${reason}
Nous comptons sur toi pour que le cercle reste agréable pour chacun. Si tu penses qu’il y a un malentendu ou si tu veux en parler, écris-nous depuis Paramètres, Aide : nous t’écouterons.`;
  if (kind === "suspend") return `Nous avons dû suspendre ton compte pendant ${duration}. Motif : ${reason}
Pendant ce temps, tu peux lire l’appli mais pas publier, commenter ni écrire. Tu peux nous écrire depuis Paramètres, Aide si tu veux en parler : nous t’écouterons.`;
  return `Nous avons dû bannir ton compte. Motif : ${reason}
Tu peux lire l’appli mais plus publier, commenter ni écrire. Si tu penses qu’il y a une erreur, écris-nous depuis Paramètres, Aide : nous réexaminerons ta situation.`;
};

// kind : "dismiss" (classer sans suite), "warn" (avertir), "suspend" (suspendre, avec `duration`), "ban" (bannir).
export const applySanction = async ({ uid, kind, duration = "", reason, itemKey = "", adminId }) => {
  const text = String(reason || "").trim();
  if (kind === "suspend" || kind === "ban") {
    const data = { kind: kind === "ban" ? "banned" : "suspended", reason: text.slice(0, 500), createdAt: serverTimestamp() };
    if (kind === "suspend") data.until = Timestamp.fromMillis(Date.now() + (SANCTION_DURATIONS[duration] || SANCTION_DURATIONS["7 jours"]));
    await setDoc(doc(db, "sanctions", uid), data);
  }
  // Le message est envoyé avant l'historique : on y garde son identifiant pour pouvoir le retirer en cas d'erreur.
  const messageId = kind !== "dismiss" ? await sendStaffMessage(uid, sanctionMessage(kind, duration, text), adminId, "", kind) : "";
  await logDecision(uid, kind, kind === "suspend" ? `${duration} — ${text}` : text, itemKey, adminId, messageId ? { messageId } : {});
};

// Retire une sanction posée par erreur : la suspension/le bannissement est levé (si `liftAccount`), le message de sanction
// disparaît de la boîte du membre (avec sa notification) et un message d'excuses le remplace. L'historique du staff garde la trace.
export const retractSanction = async ({ uid, entry, apology, liftAccount = false, itemKey = "", adminId }) => {
  if (liftAccount) await deleteDoc(doc(db, "sanctions", uid));
  if (entry.messageId) {
    try { await deleteDoc(doc(db, "users", uid, "staffMessages", entry.messageId)); } catch { /* déjà supprimé par le membre */ }
    try { await deleteDoc(doc(db, "users", uid, "notifications", `staffmsg_${entry.messageId}`)); } catch { /* notification déjà retirée */ }
  }
  await sendStaffMessage(uid, apology, adminId);
  await logDecision(uid, "retract", `Retiré (erreur) : ${entry.reason || entry.kind}`, itemKey, adminId, { refId: entry.id });
};

export const liftSanction = async (uid, adminId, itemKey = "") => {
  await deleteDoc(doc(db, "sanctions", uid));
  await logDecision(uid, "lift", "Sanction levée", itemKey, adminId);
  await sendStaffMessage(uid, "Le staff a levé ta sanction : tu peux de nouveau publier, commenter et écrire. Merci de ta compréhension.", adminId, "", "lift");
};

const documents = snapshot => snapshot.docs.map(item => ({ id: item.id, ...item.data() }));

// Onglet « Membres » : les comptes (500 au maximum), puis les sanctions suivies en direct.
export const getMembers = async () => documents(await getDocs(query(collection(db, "users"), limit(500))));
export const subscribeSanctions = (callback, onError) => onSnapshot(collection(db, "sanctions"), snapshot => callback(documents(snapshot)), onError);

// Date d'inscription d'un membre, pour la colonne « personne » d'un cas.
export const getMemberJoined = async uid => {
  try { return (await getDoc(doc(db, "users", uid))).data()?.createdAt?.toMillis?.() || 0; } catch { return 0; }
};
