<script setup>
import AdminAnnouncements from "../components/AdminAnnouncements.vue";
import AdminMaintenance from "../components/AdminMaintenance.vue";
import AdminMembers from "../components/AdminMembers.vue";
import AdminUpdate from "../components/AdminUpdate.vue";
import { updateAvailable, watchForUpdate } from "../services/appUpdate";
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { signOut } from "firebase/auth";
import { useUserStore } from "../stores/userStore";
import { auth } from "../firebase";
import { applySanction, retractSanction, findMemberByPseudo, getMemberPseudo, getModerationHistory, liftSanction, markReportNotified, resolvePostLink, sendAskMore, sendFollowUp, sendReply, sendStaffMessage, setItemStatus, subscribeDecidedCases, subscribeReports, subscribeSanction, subscribeSupportMessages } from "../services/adminService";
import { SECTIONS, STATUS_LABELS, buildPeople, countNew, reportItem, supportItem } from "../utils/adminItems";

const router = useRouter();
// La vignette des membres n’existe pas ici : c’est l’espace admin qui surveille les nouvelles versions.
onMounted(watchForUpdate);
const userStore = useUserStore();
async function logout() {
  await signOut(auth);
  userStore.logout();
  await router.push("/login");
}
const tab = ref("Bug");
const filter = ref("new");
// Noms affichés des sections (les clés restent au singulier dans les données).
const SECTION_NAMES = { Bug: "Bugs", Question: "Questions", Signalements: "Signalements", Autre: "Autres", Historique: "Historiques", Annonces: "Annonces", Maintenance: "Maintenance" };
const sectionName = section => SECTION_NAMES[section] || section;
const selectedKey = ref(null);
// Sur téléphone : la liste d'abord, puis le cas sur sa propre page (sur ordinateur, les deux restent côte à côte).
const detailOpen = ref(false);
const supportDocs = ref([]);
const reportDocs = ref([]);
const names = reactive({});
const loading = ref(true);
const error = ref("");
const toast = ref("");
const replyText = ref("");
const sending = ref(false);
let unsubscribers = [];
let toastTimer = 0;

// Statut choisi par l'admin, affiché tout de suite sans attendre la réponse du serveur (retiré dès que Firestore le confirme).
const pendingStatus = reactive({});
const rawItems = computed(() => {
  const now = new Date();
  return [
    ...supportDocs.value.map(data => supportItem(data, now)),
    ...reportDocs.value.map(data => reportItem(data, names, now)),
  ].sort((a, b) => b.sortTime - a.sortTime);
});
// Cas sur lesquels une décision a été prise. Un signalement marqué « traité » sans décision reste affiché « En cours ».
const decided = ref(new Set());
const decisionsLoaded = ref(false);
// Un signalement n'est « traité » que lorsque les 3 étapes sont faites : prévenir la personne qui signale, prévenir la personne signalée, décider.
const reportSteps = (item, isDecided = decided.value.has(item.key)) => ({ reporter: Boolean(item.reporterNotified), target: Boolean(item.targetNotified), decision: isDecided });
const stepsComplete = steps => steps.reporter && steps.target && steps.decision;
const displayStatus = item => {
  if (pendingStatus[item.key]) return pendingStatus[item.key];
  if (item.kind === "report" && item.status === "done" && decisionsLoaded.value && !stepsComplete(reportSteps(item))) return "progress";
  return item.status;
};
const items = computed(() => rawItems.value.map(item => { const status = displayStatus(item); return status === item.status ? item : { ...item, status }; }));
watch(rawItems, value => { value.forEach(item => { if (pendingStatus[item.key] === item.status) delete pendingStatus[item.key]; }); });
const list = computed(() => items.value.filter(item => item.section === tab.value && (filter.value === "all" || item.status === filter.value)));
const selected = computed(() => items.value.find(item => item.key === selectedKey.value) || null);
const count = section => countNew(items.value, section);

const flash = text => {
  toast.value = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.value = ""; }, 4000);
};
const warnOpen = ref(false);
const selectFirst = () => { selectedKey.value = list.value[0]?.key ?? null; replyText.value = ""; detailOpen.value = false; warnOpen.value = false; };
const selectedPersonId = ref(null);
const selectTab = next => {
  tab.value = next;
  selectFirst();
  selectedPersonId.value = next === "Historique" ? people.value[0]?.uid ?? null : null;
};
const pickPerson = person => { selectedPersonId.value = person.uid; detailOpen.value = true; window.scrollTo({ top: 0 }); };
const selectFilter = next => { filter.value = next; selectFirst(); };
// Quand le cas ouvert sort du filtre affiché (passé « En cours » ou « Traité »), le panneau passe au cas suivant.
watch(list, value => { if (selectedKey.value && !value.some(item => item.key === selectedKey.value)) selectFirst(); });
const pick = item => { selectedKey.value = item.key; replyText.value = ""; warnOpen.value = false; detailOpen.value = true; window.scrollTo({ top: 0 }); };
const backToList = () => { detailOpen.value = false; };

const loadNames = docs => {
  docs.forEach(data => [data.targetOwnerId, data.reporterId].forEach(async uid => {
    if (uid && !(uid in names)) {
      names[uid] = "";
      names[uid] = await getMemberPseudo(uid);
    }
  }));
};

const fail = () => { error.value = "Action impossible. Vérifie que ton compte est bien déclaré admin."; };

// Ce qu'il reste à faire avant de pouvoir passer un cas en « Traité ».
const missingSteps = item => {
  const decide = "décider (classer sans suite, avertir, suspendre ou bannir)";
  if (item.kind === "report") {
    const steps = reportSteps(item);
    return [!steps.reporter && "prévenir la personne qui a signalé", !steps.target && "prévenir la personne signalée", !steps.decision && decide].filter(Boolean);
  }
  // Une explication se ferme seulement avec « Clore la discussion ».
  if (item.kind !== "staff" || item.section === "Sanctionnés") return [];
  // Message au staff : répondre à la personne ; un bug attend aussi le message « c'est corrigé » ; une personne connue attend une décision.
  return [
    item.userId && !item.reply && `répondre à ${item.pseudo}`,
    item.userId && item.reply && item.section === "Bug" && !item.followUp && `prévenir ${item.pseudo} que c’est corrigé`,
    targetLookup.value === "found" && !decided.value.has(item.key) && decide,
  ].filter(Boolean);
};
const missingNow = computed(() => (selected.value ? missingSteps(selected.value) : []));
const joinSteps = list => (list.length > 1 ? `${list.slice(0, -1).join(", ")} et ${list[list.length - 1]}` : list[0]);

const setStatus = async status => {
  const item = selected.value;
  if (!item || item.status === status) return;
  const missing = status === "done" ? missingSteps(item) : [];
  if (missing.length) { warnOpen.value = true; return; }
  pendingStatus[item.key] = status;
  flash(status === "done" ? "Marqué comme traité : le cas est dans « Traité »" : "Le cas est maintenant dans « En cours »");
  try {
    await setItemStatus(item.kind, item.id, status);
  } catch {
    delete pendingStatus[item.key];
    toast.value = "";
    fail();
  }
};

// ---- « Sanctionnés » : le dossier reste « En cours » jusqu'au bouton « Clore la discussion » ----
const isAppeal = computed(() => selected.value?.kind === "staff" && selected.value.section === "Sanctionnés");
const appealClosed = computed(() => isAppeal.value && selected.value.status === "done");
// Les boutons de suite sont affichés (le membre a répondu) : « Clore » se met à côté d'eux, sinon dans la barre du bas.
const followChoice = computed(() => Boolean(selected.value?.reply && selected.value.memberReply && !selected.value.waitingMember && !selected.value.followUp && !showExtra.value));
const closeDiscussion = async () => {
  const item = selected.value;
  if (!item || !isAppeal.value) return;
  showExtra.value = "";
  pendingStatus[item.key] = "done";
  flash("Discussion close : le cas est dans « Traité »");
  try { await setItemStatus(item.kind, item.id, "done"); } catch { delete pendingStatus[item.key]; toast.value = ""; fail(); }
};
// La plainte de la victime : le signalement sur lequel la sanction en cours a été décidée, pour comparer avec les explications.
// Le reste (motif, anciennes décisions, autres signalements) se lit dans Historiques.
const senderHistory = ref([]);
const victimReport = computed(() => {
  if (!isAppeal.value) return null;
  const retracted = new Set(senderHistory.value.filter(entry => entry.kind === "retract").map(entry => entry.refId));
  const decision = senderHistory.value.find(entry => (entry.kind === "suspend" || entry.kind === "ban") && !retracted.has(entry.id));
  return items.value.find(item => item.kind === "report" && item.key === decision?.itemKey) || null;
});
// Sans message écrit par la victime, on affiche la raison qu'elle a cochée.
const victimWords = computed(() => {
  const text = victimReport.value?.text || "";
  return text.match(/Précisions : (« .* »)$/s)?.[1] || text.replace(/^Motif : /, "Raison cochée : ");
});
// Pour savoir sans quitter le message si la personne est encore bloquée. `undefined` : pas encore lu.
const senderSanction = ref(undefined);
let stopSenderSanction = null;
const sanctionOver = computed(() => {
  if (senderSanction.value === undefined) return "";
  if (!senderSanction.value) return "Sanction levée";
  return describeSanction(senderSanction.value) ? "" : "Sanction terminée";
});
onBeforeUnmount(() => stopSenderSanction?.());
const openPersonFile = uid => {
  selectTab("Historique");
  selectedPersonId.value = uid;
  detailOpen.value = true;
  window.scrollTo({ top: 0 });
};
watch(() => (isAppeal.value ? selected.value.userId : ""), async uid => {
  senderHistory.value = [];
  stopSenderSanction?.(); stopSenderSanction = null;
  senderSanction.value = undefined;
  if (!uid) return;
  stopSenderSanction = subscribeSanction(uid, value => { senderSanction.value = value; });
  const entries = await getModerationHistory(uid);
  if (isAppeal.value && selected.value.userId === uid) senderHistory.value = entries;
});

const reply = async () => {
  const item = selected.value;
  const text = replyText.value.trim();
  if (!item || item.kind !== "staff" || !text || sending.value) return;
  sending.value = true;
  try {
    // Un bug reste « En cours » après la première réponse, jusqu'au message « c'est corrigé ».
    const isBug = item.section === "Bug";
    // Un « souci avec quelqu'un » dont la personne est connue reste « En cours » tant qu'aucune décision n'a été prise sur elle.
    const needsDecision = item.section === "Signalements" && targetLookup.value === "found" && !decided.value.has(item.key);
    const appeal = item.section === "Sanctionnés";
    const keepOpen = isBug || appeal || item.section === "Signalements";
    await sendReply(item.id, text, item.userId, auth.currentUser?.uid, keepOpen ? "progress" : "done");
    replyText.value = "";
    flash(appeal ? `Réponse envoyée à ${item.pseudo} : le cas reste « En cours » jusqu’à « Clore la discussion »` : isBug ? `Réponse envoyée à ${item.pseudo} : le cas reste « En cours » jusqu'à la correction` : needsDecision ? `Réponse envoyée à ${item.pseudo} : le cas reste « En cours » tant que tu n'as pas décidé` : item.section === "Signalements" ? `Réponse envoyée à ${item.pseudo} : le cas reste « En cours », clique sur « Marquer comme traité » quand tu as fini` : `Réponse envoyée à ${item.pseudo} : le cas est dans « Traité »`);
  } catch { fail(); } finally { sending.value = false; }
};

// Messages du staff : un texte par destinataire (signalant, signalé, ou message libre), pré-rempli puis modifiable.
const drafts = reactive({ reporter: "", target: "", extra: "" });
const sendingTo = ref("");
// Zone d'écriture ouverte sous la conversation : "ask" (demander plus d'infos, le cas reste en cours) ou "close" (dernier message, ferme le cas).
const showExtra = ref("");
const zoomShot = ref("");
// Message tout prêt pour dire à la personne qu'on s'occupe de son problème (le cas reste « En cours »).
const openWork = () => { drafts.extra = ""; showExtra.value = "work"; };
// Exemples de messages : ils s'affichent en gris dans la zone vide et disparaissent dès qu'on écrit.
const hello = () => `Bonjour ${selected.value?.pseudo || ""}`.trim();
const replyExample = computed(() => {
  const section = selected.value?.section;
  if (section === "Sanctionnés") return `${hello()}, merci d’avoir pris le temps de t’expliquer. Nous avons lu ton message : …`;
  if (section === "Bug") return `${hello()}, merci de nous avoir signalé ce bug. Nous regardons ça et nous revenons vers toi dès que c’est corrigé.`;
  if (section === "Question") return `${hello()}, merci pour ta question. Voici la réponse : …`;
  if (section === "Signalements") return `${hello()}, merci de nous avoir prévenus. Nous avons regardé la situation et nous allons agir.`;
  return `${hello()}, merci pour ton message. Nous te répondons : …`;
});
const extraExample = computed(() => {
  if (showExtra.value === "ask") return `${hello()}, merci pour ton message. Pour mieux comprendre, peux-tu nous dire sur quel écran ça arrive et ce que tu faisais juste avant ?`;
  if (showExtra.value === "work") return `${hello()}, merci pour ta réponse. Nous sommes bien en train de nous occuper de ton problème, nous te tenons au courant dès que c’est réglé.`;
  return selected.value?.memberReply ? `${hello()}, merci pour ces précisions. C’est réglé, tu peux réessayer. Bonne journée !` : `${hello()}, bonne nouvelle : le bug est corrigé, tu peux réessayer. Merci de nous l’avoir signalé !`;
});
const reporterTemplate = item => `Bonjour${item.reporterName ? " " + item.reporterName : ""}, merci d’avoir pris le temps de nous écrire : ça nous aide à garder le cercle agréable pour tout le monde. Nous avons regardé la situation et nous avons agi. Si ça continue, ou si tu as besoin d’en parler, écris-nous, on est là pour t’écouter.`;
const targetTemplate = item => `Bonjour${item.targetName ? " " + item.targetName : ""}, nous t’écrivons car un signalement a été fait à propos de ${item.targetType === "post" ? "l’une de tes publications" : "ton profil"}. Nous voulons que le cercle reste un endroit agréable pour tout le monde, et nous comptons sur toi pour ça. Si tu penses qu’il y a un malentendu ou si tu veux en parler, écris-nous depuis Paramètres, Aide : nous t’écouterons.`;
watch(() => [selected.value?.key, selected.value?.reporterName, selected.value?.targetName], () => {
  const item = selected.value;
  drafts.extra = "";
  showExtra.value = "";
  // Les zones restent vides : le modèle s'affiche seulement en exemple (gris) et disparaît dès qu'on écrit.
  drafts.reporter = "";
  drafts.target = "";
}, { immediate: true });

const draftExample = slot => (selected.value?.kind !== "report" ? "" : slot === "reporter" ? reporterTemplate(selected.value) : slot === "target" ? targetTemplate(selected.value) : "");
const recipients = computed(() => {
  const item = selected.value;
  if (!item) return [];
  if (item.kind === "report") return [
    { slot: "reporter", uid: item.reporterId, label: `Prévenir la personne qui a signalé${item.reporterName ? " (" + item.reporterName + ")" : ""}`, done: item.reporterNotified, doneLabel: `Message envoyé à la personne qui a signalé${item.reporterName ? " (" + item.reporterName + ")" : ""}` },
    { slot: "target", uid: item.userId, label: `Prévenir la personne signalée${item.targetName ? " (" + item.targetName + ")" : ""}`, done: item.targetNotified, doneLabel: `Message envoyé à la personne signalée${item.targetName ? " (" + item.targetName + ")" : ""}` },
  ];
  return [];
});

const sendMessage = async recipient => {
  const item = selected.value;
  const text = drafts[recipient.slot === "ask" ? "extra" : recipient.slot].trim();
  if (!item || !recipient.uid || text.length < 3 || sendingTo.value) return;
  sendingTo.value = recipient.slot;
  try {
    let complete = false;
    // Dernier message du staff dans la demande (« c'est corrigé », ou réponse à la réponse du membre) : il reste dans le cas et le ferme.
    if (recipient.slot === "extra" && item.kind === "staff") {
      pendingStatus[item.key] = "done";
      try { await sendFollowUp(item.id, text, item.userId, auth.currentUser?.uid); } catch (error) { delete pendingStatus[item.key]; throw error; }
      drafts.extra = "";
      showExtra.value = "";
      flash("Message envoyé : le cas est dans « Traité »");
      return;
    }
    if (recipient.slot === "ask" && item.kind === "staff") {
      await sendAskMore(item.id, text, item.userId, auth.currentUser?.uid, item.more);
      drafts.extra = "";
      showExtra.value = "";
      flash(`Message envoyé à ${item.pseudo} : le cas reste « En cours »`);
      return;
    }
    await sendStaffMessage(recipient.uid, text, auth.currentUser?.uid, item.kind === "report" ? item.id : "");
    if (item.kind === "report") {
      // Prévenir quelqu'un met le cas « En cours » ; seule une décision sur la personne (classer, avertir, suspendre, bannir) le passe en « Traité ».
      const steps = reportSteps(item);
      steps[recipient.slot] = true;
      complete = stepsComplete(steps);
      await markReportNotified(item.id, recipient.slot, "progress");
    }
    flash(item.kind !== "report" ? "Message envoyé" : complete ? "Message envoyé : tout est fait, clique sur « Marquer comme traité »" : "Message envoyé : le cas reste « En cours » tant que tout n’est pas fait");
  } catch { fail(); } finally { sendingTo.value = ""; }
};

// Renvoie vers la publication signalée (fil de la communauté ou profil de son auteur).
const openPost = async item => {
  const link = await resolvePostLink(item.targetId, item.userId);
  if (link) router.push(link); else flash("Cette publication n’existe plus.");
};

// ---- Sanctionner la personne concernée (signalée, ou nommée dans un message « souci avec quelqu'un ») ----
const targetLookup = ref("none"); // none | loading | found | missing
const target = ref(null);
// « Marquer comme traité » est refusé (avec un message) tant qu'il reste une étape à faire sur un signalement.
// Le bouton n'apparaît que lorsque tout est fait : tant qu'il manque quelque chose, on affiche ce qu'il reste à faire.
const canMarkDone = computed(() => !isAppeal.value && selected.value?.status !== "done" && missingNow.value.length === 0);
const sanction = ref(null);
const history = ref([]);
const modal = ref(null);
const duration = ref("7 jours");
const reason = ref("");
const busyModal = ref(false);
let stopSanction = null;
const SANCTION_LABELS = { dismiss: "Classer sans suite", warn: "Avertir", suspend: "Suspendre", ban: "Bannir" };
const LOG_LABELS = { dismiss: "Classé sans suite", warn: "Avertissement", suspend: "Suspension", ban: "Bannissement", lift: "Sanction levée", retract: "Sanction retirée (erreur)" };
const RETRACT_NAMES = { warn: "l’avertissement", suspend: "la suspension", ban: "le bannissement" };
const describeSanction = value => {
  if (!value) return null;
  if (value.kind === "banned") return "Banni";
  const until = value.until?.toMillis ? value.until.toMillis() : 0;
  return until > Date.now() ? `Suspendu jusqu’au ${new Date(until).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` : null;
};

// ---- Historique : les personnes signalées et leur fiche ----
const sanctionedIds = ref([]);
const people = computed(() => {
  const reported = buildPeople(items.value, names);
  const known = new Set(reported.map(person => person.uid));
  const others = sanctionedIds.value.filter(uid => !known.has(uid)).map(uid => ({ uid, name: names[uid] || "Membre", count: 0, reports: [], last: "", level: "progress", summary: "Sanction depuis un message au staff" }));
  return [...reported, ...others];
});
// Sur l'onglet Historique, la première personne est ouverte dès que la liste est prête.
watch(people, list => { if (tab.value === "Historique" && !selectedPersonId.value && list.length) selectedPersonId.value = list[0].uid; });
const selectedPerson = computed(() => people.value.find(person => person.uid === selectedPersonId.value) || null);
const personSanction = ref(null);
const personHistory = ref([]);
let stopPersonSanction = null;
watch(selectedPersonId, async uid => {
  stopPersonSanction?.(); stopPersonSanction = null;
  personSanction.value = null; personHistory.value = [];
  if (!uid) return;
  stopPersonSanction = subscribeSanction(uid, value => { personSanction.value = value; });
  const entries = await getModerationHistory(uid);
  if (selectedPersonId.value === uid) personHistory.value = entries;
});
onBeforeUnmount(() => stopPersonSanction?.());
// « Déjà signalée N autres fois » dans un cas : les autres signalements de la même personne.
const otherReports = computed(() => (target.value ? items.value.filter(item => item.kind === "report" && item.userId === target.value.uid && item.key !== selected.value?.key).length : 0));
const logDate = value => (value?.toDate ? value.toDate().toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "À l’instant");
const loadHistory = async () => { history.value = target.value ? await getModerationHistory(target.value.uid) : []; };

watch(() => selected.value?.key, async () => {
  const item = selected.value;
  stopSanction?.(); stopSanction = null;
  target.value = null; sanction.value = null; history.value = []; targetLookup.value = "none";
  if (!item) return;
  if (item.kind === "report" && item.userId) {
    target.value = { uid: item.userId, pseudo: item.targetName || "ce membre" };
    targetLookup.value = "found";
  } else if (item.aboutPseudo) {
    targetLookup.value = "loading";
    const key = item.key;
    const member = await findMemberByPseudo(item.aboutPseudo);
    if (selected.value?.key !== key) return;
    target.value = member;
    targetLookup.value = member ? "found" : "missing";
  }
  if (target.value) {
    const uid = target.value.uid;
    stopSanction = subscribeSanction(uid, value => { sanction.value = value; });
    loadHistory();
  }
}, { immediate: true });
onBeforeUnmount(() => stopSanction?.());

const openModal = kind => { modal.value = kind; reason.value = ""; };
const confirmSanction = async () => {
  const item = selected.value;
  if (!item || !target.value || busyModal.value || reason.value.trim().length < 5) return;
  busyModal.value = true;
  try {
    await applySanction({ uid: target.value.uid, kind: modal.value, duration: duration.value, reason: reason.value, itemKey: item.key, adminId: auth.currentUser?.uid });
    const complete = item.section === "Signalements" ? false : item.kind === "staff" ? Boolean(item.reply) : true;
    const allDone = item.kind === "report" ? stepsComplete(reportSteps(item, true)) : item.kind === "staff" ? Boolean(item.reply) : true;
    try { await setItemStatus(item.kind, item.id, complete ? "done" : "progress"); } catch { /* le statut peut rester inchangé */ }
    const label = modal.value === "suspend" ? `Suspendu ${duration.value}` : modal.value === "ban" ? "Banni définitivement" : modal.value === "warn" ? "Avertissement envoyé" : "Classé sans suite";
    flash(complete ? `${label} : le cas est dans « Traité »` : allDone ? `${label}. Tout est fait : clique sur « Marquer comme traité »` : item.kind === "staff" ? `${label}. Le cas reste « En cours » : il reste à répondre à ${item.pseudo}` : `${label}. Le cas reste « En cours » : il reste à prévenir les personnes`);
    modal.value = null;
    loadHistory();
  } catch { fail(); } finally { busyModal.value = false; }
};
// ---- Retirer une sanction posée par erreur ----
const retractOpen = ref(false);
const retractId = ref("");
const apology = ref("");
// La personne visée : celle de la fiche ouverte dans « Historiques ».
const subject = computed(() => {
  const person = selectedPerson.value;
  return person ? { uid: person.uid, pseudo: person.name, history: personHistory.value, sanction: personSanction.value } : null;
});
const reloadSubject = async uid => {
  const entries = await getModerationHistory(uid);
  if (selectedPersonId.value === uid) personHistory.value = entries;
};
const retractable = computed(() => {
  const entries = subject.value?.history || [];
  const done = new Set(entries.filter(entry => entry.kind === "retract").map(entry => entry.refId));
  return entries.filter(entry => RETRACT_NAMES[entry.kind] && !done.has(entry.id));
});
// « Anciennes sanctions » : avertissements, suspensions et bannissements passés. Les erreurs retirées ne s'affichent pas,
// et une levée n'a pas sa propre ligne : elle est notée « levée » à côté de la sanction. (`history` : de la plus récente à la plus ancienne.)
const pastSanctions = computed(() => {
  let current = Boolean(describeSanction(personSanction.value));
  let lifted = false;
  const past = [];
  const kept = new Set(retractable.value.map(entry => entry.id));
  for (const entry of personHistory.value) {
    if (entry.kind === "lift") { lifted = true; continue; }
    if (!kept.has(entry.id)) continue;
    if (entry.kind === "warn") { past.push(entry); continue; }
    // La sanction en cours est déjà affichée dans « En ce moment ».
    if (current) { current = false; lifted = false; continue; }
    past.push({ ...entry, end: lifted ? "levée" : "terminée" });
    lifted = false;
  }
  return past;
});
const retractEntry = computed(() => retractable.value.find(entry => entry.id === retractId.value) || null);
const apologyFor = entry => {
  const agree = entry.kind === "suspend" ? "e" : "";
  return `Bonjour${subject.value && subject.value.pseudo !== "Membre" ? " " + subject.value.pseudo : ""}, nous avons regardé de nouveau ta situation et nous nous sommes trompés : ${RETRACT_NAMES[entry.kind]} n’aurait pas dû t’être appliqué${agree}. Nous l’avons retiré${agree} et nous sommes désolés pour la gêne. Merci de ta patience et de ta compréhension.`;
};
const pickRetract = id => { retractId.value = id; const entry = retractable.value.find(item => item.id === id); apology.value = entry ? apologyFor(entry) : ""; };
const openRetract = () => { retractOpen.value = true; pickRetract(retractable.value[0]?.id || ""); };
const confirmRetract = async () => {
  const entry = retractEntry.value;
  const person = subject.value;
  if (!entry || !person || busyModal.value || apology.value.trim().length < 10) return;
  busyModal.value = true;
  try {
    // Le compte n'est débloqué que si c'est la dernière suspension/le dernier bannissement encore en cours.
    const newestBlock = retractable.value.find(item => item.kind === "suspend" || item.kind === "ban");
    const liftAccount = Boolean(person.sanction) && (entry.kind === "suspend" || entry.kind === "ban") && newestBlock?.id === entry.id;
    await retractSanction({ uid: person.uid, entry, apology: apology.value, liftAccount, adminId: auth.currentUser?.uid });
    flash("Sanction retirée, excuses envoyées");
    retractOpen.value = false;
    reloadSubject(person.uid);
  } catch { fail(); } finally { busyModal.value = false; }
};
const lift = async () => {
  const person = subject.value;
  if (!person || busyModal.value) return;
  busyModal.value = true;
  try {
    await liftSanction(person.uid, auth.currentUser?.uid);
    flash("Sanction levée");
    reloadSubject(person.uid);
  } catch { fail(); } finally { busyModal.value = false; }
};

onMounted(() => {
  const onError = () => { loading.value = false; error.value = "Lecture impossible. Ton compte n’est pas déclaré admin."; };
  unsubscribers = [
    subscribeDecidedCases((keys, uids) => {
      decided.value = keys;
      decisionsLoaded.value = true;
      sanctionedIds.value = uids;
      loadNames(uids.map(uid => ({ targetOwnerId: uid })));
    }, () => {}),
    subscribeSupportMessages(docs => { supportDocs.value = docs; loading.value = false; if (!selectedKey.value && tab.value !== "Historique") selectFirst(); }, onError),
    subscribeReports(docs => { reportDocs.value = docs; loadNames(docs); loading.value = false; if (!selectedKey.value && tab.value !== "Historique") selectFirst(); }, onError),
  ];
});
onBeforeUnmount(() => { unsubscribers.forEach(stop => stop()); clearTimeout(toastTimer); });
</script>

<template>
  <div class="adm" :class="{ 'adm--case': detailOpen }">
    <aside class="adm-side">
      <div class="adm-brand"><span>c</span> Cerclia <em>Admin</em></div>
      <button type="button" class="adm-back" @click="logout">Se déconnecter</button>
      <nav>
        <button v-for="section in SECTIONS" :key="section" type="button" :class="['sec-' + section, { on: tab === section }]" @click="selectTab(section)"><span class="dot"></span>{{ sectionName(section) }} <b v-if="count(section)">{{ count(section) }}</b></button>
        <button type="button" :class="['sec-Historique', { on: tab === 'Historique' }]" @click="selectTab('Historique')"><span class="dot"></span>Historiques</button>
        <button type="button" :class="['sec-Membres', { on: tab === 'Membres' }]" @click="selectTab('Membres')"><span class="dot"></span>Membres</button>
        <button type="button" :class="['sec-Annonces', { on: tab === 'Annonces' }]" @click="selectTab('Annonces')"><span class="dot"></span>Annonces</button>
        <button type="button" :class="['sec-Maintenance', { on: tab === 'Maintenance' }]" @click="selectTab('Maintenance')"><span class="dot"></span>Maintenance</button>
        <button type="button" :class="['sec-MiseAJour', { on: tab === 'Mise à jour' }]" @click="selectTab('Mise à jour')"><span class="dot"></span>Mise à jour<span v-if="updateAvailable" class="adm-new" aria-label="Nouvelle version"></span></button>
      </nav>
    </aside>

    <main class="adm-main">
      <header>
        <h1>{{ sectionName(tab) }}</h1>
        <div v-if="tab !== 'Historique' && tab !== 'Membres' && tab !== 'Annonces' && tab !== 'Maintenance' && tab !== 'Mise à jour'" class="adm-filters">
          <button v-for="f in ['new', 'progress', 'done']" :key="f" type="button" :class="{ on: filter === f }" @click="selectFilter(f)">{{ STATUS_LABELS[f] }}</button>
        </div>
      </header>

      <p v-if="error" class="adm-error" role="alert">{{ error }}</p>

      <AdminAnnouncements v-if="tab === 'Annonces'" />
      <AdminMaintenance v-else-if="tab === 'Maintenance'" />
      <AdminMembers v-else-if="tab === 'Membres'" />
      <AdminUpdate v-else-if="tab === 'Mise à jour'" />
      <div v-else-if="tab === 'Historique'" class="adm-grid">
        <ul class="adm-list">
          <li v-for="person in people" :key="person.uid">
            <button type="button" :class="{ on: person.uid === selectedPersonId }" @click="pickPerson(person)">
              <span class="row1"><strong>{{ person.name }}</strong><span class="chip" :class="person.level">{{ person.count ? person.count + " signalement" + (person.count > 1 ? "s" : "") : "Sanction" }}</span></span>
              <span v-if="person.last" class="row2">Dernier : {{ person.last }}</span>
              <span class="row3">{{ person.summary }}</span>
            </button>
          </li>
          <li v-if="loading" class="adm-empty">Chargement…</li>
          <li v-else-if="!people.length" class="adm-empty">Aucune personne signalée ou sanctionnée pour l’instant ✓</li>
        </ul>

        <section v-if="selectedPerson" class="adm-detail">
          <button type="button" class="adm-case-back" @click="backToList">← Retour à la liste</button>
          <div class="d-head">
            <div><h2>{{ selectedPerson.name }}</h2><p v-if="!selectedPerson.count">{{ selectedPerson.summary }}</p></div>
            <span v-if="describeSanction(personSanction)" class="chip banned">{{ describeSanction(personSanction) }}</span>
          </div>
          <div class="d-links"><router-link class="r-mail" :to="'/profil/' + selectedPerson.uid">Voir le profil</router-link></div>
          <div v-if="describeSanction(personSanction) || retractable.length" class="why">
            <h3 class="d-section">En ce moment</h3>
            <p v-if="describeSanction(personSanction)"><strong>{{ personSanction.kind === "banned" ? "Bannissement" : "Suspension" }}</strong> : « {{ personSanction.reason }} »</p>
            <p v-else>Aucune sanction en cours ✓</p>
            <div v-if="describeSanction(personSanction)" class="d-actions">
              <button type="button" class="ghost" :disabled="busyModal" @click="lift">Lever la sanction</button>
              <button v-if="retractable.length" type="button" class="ghost" @click="openRetract">Retirer une sanction (erreur)</button>
            </div>
          </div>
          <details v-if="selectedPerson.count" :key="'reports-' + selectedPerson.uid" class="h-more">
            <summary>Signalements reçus <span>({{ selectedPerson.count }})</span></summary>
            <ul class="h-list">
              <li v-for="report in selectedPerson.reports" :key="report.key">
                <span class="h-date">{{ report.date }}</span>
                <span class="h-what">{{ report.text.replace(/^Motif : /, "").split(".")[0] }} <em>par {{ report.reporterName || "un membre" }}</em></span>
              </li>
            </ul>
          </details>
          <details v-if="pastSanctions.length" :key="'past-' + selectedPerson.uid" class="h-more">
            <summary>Anciennes sanctions <span>({{ pastSanctions.length }})</span></summary>
            <ul class="h-list">
              <li v-for="entry in pastSanctions" :key="entry.id"><span class="h-date">{{ logDate(entry.createdAt) }}</span><span class="h-what">{{ LOG_LABELS[entry.kind] }}<template v-if="entry.reason"> : {{ entry.reason }}</template> <em v-if="entry.end">· {{ entry.end }}</em></span></li>
            </ul>
            <!-- Sans sanction en cours, la correction d'une erreur passée reste possible ici, sans bouton en évidence. -->
            <button v-if="!describeSanction(personSanction) && retractable.length" type="button" class="r-mail r-btn" @click="openRetract">Une de ces sanctions était une erreur ?</button>
          </details>
        </section>
        <section v-else class="adm-detail adm-empty">Sélectionne une personne dans la liste.</section>
      </div>

      <div v-else class="adm-grid">
        <ul class="adm-list">
          <li v-for="item in list" :key="item.key">
            <button type="button" :class="{ on: item.key === selectedKey }" @click="pick(item)">
              <span class="row1"><strong>{{ item.pseudo }}</strong><span class="chip" :class="item.status">{{ STATUS_LABELS[item.status] }}</span></span>
              <span v-if="item.needsReply" class="reply-tag">↩ Réponse du membre</span>
              <span class="row2"><i>{{ item.category }}</i> · {{ item.date }}</span>
              <span class="row3">{{ item.text }}</span>
            </button>
          </li>
          <li v-if="loading" class="adm-empty">Chargement…</li>
          <li v-else-if="!list.length" class="adm-empty">Rien ici. Tout est à jour ✓</li>
        </ul>

        <section v-if="selected" class="adm-detail">
          <button type="button" class="adm-case-back" @click="backToList">← Retour à la liste</button>
          <div class="d-head">
            <div><h2>{{ selected.pseudo }}</h2><p>{{ selected.email }}</p></div>
            <span class="chip" :class="selected.status">{{ STATUS_LABELS[selected.status] }}</span>
          </div>
          <p class="d-meta"><i>{{ selected.category }}</i> · {{ selected.date }}<template v-if="selected.kind === 'staff'"> · via le formulaire</template><template v-else> · signalement d’un membre</template></p>
          <p v-if="isAppeal && sanctionOver" class="lifted">✓ {{ sanctionOver }}</p>
          <div v-if="isAppeal && selected.userId" class="why">
            <h3 class="d-section">La plainte de la victime</h3>
            <template v-if="victimReport">
              <p>{{ victimWords }}</p>
              <small>{{ victimReport.reporterName || "un membre" }} · {{ victimReport.date }}</small>
            </template>
            <p v-else>Aucune plainte liée à cette sanction.</p>
            <button type="button" class="r-mail r-btn" @click="openPersonFile(selected.userId)">Voir sa fiche dans Historiques →</button>
          </div>
          <p class="d-text">{{ selected.text }}</p>
          <ul v-if="selected.screenshots?.length" class="d-shots" aria-label="Captures d’écran jointes">
            <li v-for="(url, index) in selected.screenshots" :key="url"><button type="button" @click="zoomShot = url"><img :src="url" :alt="'Capture d’écran ' + (index + 1)" loading="lazy" /></button></li>
          </ul>
          <div class="d-links">
            <button v-if="selected.kind === 'report' && selected.targetType === 'post'" type="button" class="r-mail r-btn" @click="openPost(selected)">Voir la publication signalée</button>
            <router-link v-if="selected.kind === 'report' && selected.userId" class="r-mail" :to="'/profil/' + selected.userId">Voir le profil du signalé</router-link>
            <router-link v-if="selected.kind === 'staff' && selected.aboutPseudo && targetLookup === 'found' && target" class="r-mail" :to="'/profil/' + target.uid">Voir le profil du signalé ({{ target.pseudo }})</router-link>
          </div>

          <div v-if="selected.kind === 'staff'" class="d-block">
            <h3 class="d-section">Répondre</h3>
            <div v-if="selected.reply" class="r-bubble">
              <small>Ta réponse · {{ selected.replyDate }} · visible dans « Mes échanges avec le staff » de {{ selected.pseudo }}</small>
              <p>{{ selected.reply }}</p>
            </div>
            <div v-if="selected.memberReply" class="r-bubble r-bubble--member">
              <small>Réponse de {{ selected.pseudo }} · {{ selected.memberReplyDate }}</small>
              <p>{{ selected.memberReply }}</p>
            </div>
            <div v-for="(entry, index) in selected.more" :key="index" :class="['r-bubble', { 'r-bubble--member': entry.from === 'me' }]">
              <small>{{ entry.from === "me" ? "Réponse de " + selected.pseudo : "Ta demande d’infos" }} · {{ entry.date }}</small>
              <p>{{ entry.text }}</p>
            </div>
            <div v-if="selected.followUp" class="r-bubble">
              <small>Ton message de suite · {{ selected.followUpDate }} · reçu par {{ selected.pseudo }}</small>
              <p>{{ selected.followUp }}</p>
            </div>
            <template v-if="!selected.reply && !appealClosed">
              <label class="m-field">Message pour {{ selected.pseudo }}
                <textarea v-model="replyText" rows="3" maxlength="1000" :placeholder="replyExample"></textarea>
              </label>
              <div class="r-actions">
                <button type="button" class="primary" :disabled="replyText.trim().length < 3 || sending" @click="reply">{{ sending ? "Envoi…" : "Envoyer la réponse" }}</button>
              </div>
              <p class="m-note">Elle arrive dans « Mes échanges avec le staff » de la personne, avec une notification dans la cloche. {{ selected.section === "Bug" ? "Le bug reste « En cours » jusqu'à ce que tu préviennes que c’est corrigé." : "Le message passe en « Traité »." }}</p>
            </template>
            <template v-else-if="selected.userId && !selected.followUp && !appealClosed && (selected.section === 'Bug' || selected.memberReply)">
              <p v-if="selected.waitingMember" class="m-note">En attente de la réponse de {{ selected.pseudo }}. Le cas reste « En cours ».</p>
              <div v-if="!showExtra" class="r-choice">
                <button v-if="selected.memberReply && !selected.waitingMember" type="button" class="r-more" @click="showExtra = 'ask'">+ Demander plus d’infos à {{ selected.pseudo }}</button>
                <button v-if="selected.memberReply && !selected.waitingMember && !isAppeal" type="button" class="r-more" @click="openWork">+ Prévenir qu’on s’en occupe</button>
                <button v-if="isAppeal && followChoice" type="button" class="r-more" @click="closeDiscussion">Clore la discussion</button>
                <button v-if="!isAppeal" type="button" class="r-more" @click="showExtra = 'close'">{{ selected.memberReply ? "+ Répondre et clore le cas" : "+ Prévenir " + selected.pseudo + " que c’est corrigé" }}</button>
              </div>
              <template v-else>
                <label class="m-field">{{ showExtra === "work" ? "Ton message pour " + selected.pseudo : showExtra === "ask" ? "Ta demande d’infos pour " + selected.pseudo : selected.memberReply ? "Ta réponse à " + selected.pseudo : "Message « c’est corrigé » pour " + selected.pseudo }}
                  <textarea v-model="drafts.extra" rows="3" maxlength="1000" :placeholder="extraExample"></textarea>
                </label>
                <div class="r-actions">
                  <button type="button" class="primary" :disabled="drafts.extra.trim().length < 3 || sendingTo === 'extra' || sendingTo === 'ask'" @click="sendMessage({ slot: showExtra === 'close' ? 'extra' : 'ask', uid: selected.userId })">{{ sendingTo === "extra" || sendingTo === "ask" ? "Envoi…" : "Envoyer" }}</button>
                  <button type="button" class="ghost" @click="showExtra = ''">Annuler</button>
                </div>
                <p class="m-note">{{ showExtra !== "close" ? "Il arrive dans la même conversation, avec une notification. Le cas reste « En cours » : " + selected.pseudo + " peut répondre une fois, puis tu pourras reposer une question ou clore." : "Il arrive dans « Mes échanges avec le staff » de la personne, avec une notification dans la cloche. Il apparaît dans la même conversation que sa demande. Le cas passe en « Traité »." }}</p>
              </template>
            </template>
          </div>

          <div v-if="recipients.length" class="d-block">
            <h3 class="d-section">Prévenir les personnes</h3>
            <div v-for="recipient in recipients" :key="recipient.slot" class="d-sub">
              <p v-if="recipient.done" class="r-done r-done--line">✓ {{ recipient.doneLabel }}</p>
              <template v-else>
                <label class="m-field">{{ recipient.label }}
                  <textarea v-model="drafts[recipient.slot]" rows="4" maxlength="1000" :placeholder="draftExample(recipient.slot)"></textarea>
                </label>
                <div class="r-actions">
                  <button type="button" class="primary" :disabled="drafts[recipient.slot].trim().length < 3 || sendingTo === recipient.slot" @click="sendMessage(recipient)">{{ sendingTo === recipient.slot ? "Envoi…" : "Envoyer" }}</button>
                </div>
              </template>
            </div>
            <p class="m-note">Ces messages arrivent dans « Mes échanges avec le staff » (Paramètres, Aide), avec une notification dans la cloche.</p>
          </div>
          <p v-if="selected.kind === 'staff' && selected.section === 'Signalements' && !selected.aboutPseudo" class="m-note">Aucune personne n’est indiquée dans ce message : pas de sanction possible depuis ici.</p>
          <p v-if="selected.aboutPseudo" class="m-note">Personne concernée, d’après le message : <strong>{{ selected.aboutPseudo }}</strong><template v-if="targetLookup === 'loading'"> · recherche…</template><template v-else-if="targetLookup === 'missing'"> · <em>aucun membre avec ce pseudo : vérifie l’orthographe.</em></template></p>
          <div v-if="target" class="d-target">
            <div class="t-head">
              <span class="t-avatar">{{ (target.pseudo || "?")[0].toUpperCase() }}</span>
              <div><strong>{{ target.pseudo }}</strong><small>Personne concernée</small></div>
            </div>
            <div v-if="history.length" class="t-history">
              <h3>Historique</h3>
              <ul><li v-for="entry in history" :key="entry.id"><span>{{ logDate(entry.createdAt) }}</span>{{ LOG_LABELS[entry.kind] || entry.kind }}<template v-if="entry.reason"> — {{ entry.reason }}</template></li></ul>
            </div>
            <p v-if="otherReports" class="t-seen" :class="otherReports >= 3 ? 't-seen--many' : 't-seen--some'">Déjà signalée {{ otherReports }} autre{{ otherReports > 1 ? "s" : "" }} fois : voir l’onglet Historique</p>
            <div v-if="selected.status !== 'done'" class="t-actions">
              <template v-if="selected.status !== 'done'">
                <button type="button" class="ghost" @click="openModal('dismiss')">Classer sans suite</button>
                <button type="button" class="ghost" @click="openModal('warn')">Avertir</button>
                <button type="button" class="warn" @click="openModal('suspend')">Suspendre</button>
                <button type="button" class="danger-btn" @click="openModal('ban')">Bannir</button>
              </template>
            </div>
          </div>
          <p v-if="appealClosed" class="m-note">Discussion close : la personne ne peut plus répondre dans ce message.</p>
          <div v-if="selected.status === 'new' || canMarkDone || (isAppeal && !appealClosed && !followChoice)" class="d-actions">
            <button v-if="isAppeal && !appealClosed && !followChoice" type="button" class="primary" @click="closeDiscussion">Clore la discussion</button>
            <button v-if="selected.status === 'new'" type="button" class="ghost" @click="setStatus('progress')">En cours</button>
            <button v-if="canMarkDone" type="button" class="primary" @click="setStatus('done')">Marquer comme traité</button>
          </div>
          <p v-if="selected.status !== 'done' && missingNow.length" class="d-warn">Pour pouvoir marquer ce cas comme traité, il reste à {{ joinSteps(missingNow) }}.</p>
        </section>
        <section v-else class="adm-detail adm-empty">Sélectionne un message dans la liste.</section>
      </div>
    </main>
    <div v-if="modal && target" class="adm-backdrop" @click.self="modal = null">
      <form class="adm-modal" @submit.prevent="confirmSanction">
        <header><h2>{{ SANCTION_LABELS[modal] }} {{ target.pseudo }}</h2><button type="button" aria-label="Fermer" @click="modal = null">×</button></header>
        <div v-if="modal === 'suspend'" class="m-durations"><button v-for="d in ['24 heures', '7 jours', '30 jours']" :key="d" type="button" :class="{ on: duration === d }" @click="duration = d">{{ d }}</button></div>
        <p v-if="modal === 'ban'" class="m-alert">Le bannissement est sans date de fin : la personne ne pourra plus publier, commenter ni écrire (tu pourras lever la sanction).</p>
        <p v-if="modal === 'suspend'" class="m-note">Pendant la suspension, la personne peut lire l’appli mais ne peut plus publier, commenter ni écrire. Elle voit un bandeau avec le motif.</p>
        <p v-if="modal === 'dismiss'" class="m-note">Rien n’est envoyé à la personne. La décision est seulement ajoutée à l’historique.</p>
        <label class="m-field">{{ modal === "warn" ? "Message envoyé à la personne" : modal === "dismiss" ? "Note pour l’historique" : "Motif (envoyé à la personne)" }}
          <textarea v-model="reason" rows="3" maxlength="500" placeholder="Ex. : propos insultants envers un autre membre"></textarea>
        </label>
        <div class="m-actions"><button type="button" class="ghost" @click="modal = null">Annuler</button><button type="submit" :class="modal === 'ban' ? 'danger-solid' : 'primary'" :disabled="reason.trim().length < 5 || busyModal">{{ busyModal ? "Envoi…" : "Confirmer" }}</button></div>
      </form>
    </div>
    <div v-if="retractOpen && subject" class="adm-backdrop" @click.self="retractOpen = false">
      <form class="adm-modal" @submit.prevent="confirmRetract">
        <header><h2>Retirer une sanction de {{ subject.pseudo }}</h2><button type="button" aria-label="Fermer" @click="retractOpen = false">×</button></header>
        <p class="m-note">À utiliser quand la sanction était une erreur. Elle disparaît de la boîte de la personne (et de la cloche), son compte est débloqué si besoin, et le message d’excuses ci-dessous lui est envoyé. L’historique du staff garde la trace.</p>
        <div class="m-durations m-pick"><button v-for="entry in retractable" :key="entry.id" type="button" :class="{ on: retractId === entry.id }" @click="pickRetract(entry.id)">{{ LOG_LABELS[entry.kind] }} · {{ logDate(entry.createdAt) }}</button></div>
        <p v-if="retractEntry && retractEntry.reason" class="m-note">Motif de l’époque : {{ retractEntry.reason }}</p>
        <label class="m-field">Message d’excuses (envoyé à la personne)
          <textarea v-model="apology" rows="5" maxlength="1000"></textarea>
        </label>
        <div class="m-actions"><button type="button" class="ghost" @click="retractOpen = false">Annuler</button><button type="submit" class="primary" :disabled="apology.trim().length < 10 || !retractEntry || busyModal">{{ busyModal ? "Envoi…" : "Retirer et envoyer les excuses" }}</button></div>
      </form>
    </div>
    <div v-if="zoomShot" class="adm-backdrop adm-zoom" @click="zoomShot = ''">
      <img :src="zoomShot" alt="Capture d’écran en grand" />
      <a :href="zoomShot" target="_blank" rel="noopener noreferrer" @click.stop>Ouvrir dans un nouvel onglet</a>
    </div>
    <div v-if="toast" class="adm-toast" role="status">{{ toast }}</div>
  </div>
</template>

<style scoped>
.adm { display: grid; grid-template-rows: minmax(0, 1fr); height: 100svh; overflow: hidden; grid-template-columns: 236px 1fr; color: #23332d; background: #f3f6f1; font-family: 'DM Sans', sans-serif; }
.adm-side { display: flex; flex-direction: column; gap: 22px; min-height: 0; overflow-y: auto; padding: 22px 16px; color: #dfe8e1; background: #19382f; }
.adm-brand { font: 700 16px 'Space Grotesk', sans-serif; letter-spacing: .02em; }
.adm-brand span { display: inline-grid; width: 26px; height: 26px; margin-right: 6px; place-items: center; border-radius: 4px; color: #19382f; background: #c9ef74; }
.adm-brand em { margin-left: 4px; padding: 2px 7px; border-radius: 10px; color: #19382f; background: #c9ef74; font: 700 10px 'DM Sans', sans-serif; text-transform: uppercase; font-style: normal; }
.adm-side nav { display: grid; gap: 4px; }
.adm-side nav button { display: flex; align-items: center; justify-content: flex-start; padding: 10px 12px; border: 0; border-radius: 6px; color: #cfe0d4; background: transparent; font: 600 13px 'DM Sans', sans-serif; text-align: left; cursor: pointer; }
.adm-side nav button.on { color: #19382f; background: #c9ef74; }
.adm-side nav b { min-width: 20px; margin-left: auto; padding: 1px 6px; border-radius: 10px; color: #fff; background: #d0594a; font-size: 11px; text-align: center; }
.adm-side nav .dot { display: inline-block; width: 8px; height: 8px; margin-right: 10px; border-radius: 50%; }
.adm-side nav .sec-Bug .dot { background: #e5776a; }
.adm-side nav .sec-Question .dot { background: #6fa3e0; }
.adm-side nav .sec-Signalements .dot { background: #f0bd4f; }
.adm-side nav .sec-Autre .dot { background: #9fd07a; }
.adm-side nav .sec-Sanctionnés .dot { background: #e98a7c; }
.adm-side nav .sec-Historique .dot { background: #b79af0; }
.adm-side nav .sec-Annonces .dot { background: #6fd0c2; }
.adm-side nav .sec-Maintenance .dot { background: #e8a53a; }
.adm-side nav .sec-Membres .dot { background: #f08fc0; }
.adm-side nav .sec-MiseAJour .dot { background: #c9ef74; }
.adm-side nav button.on .dot { box-shadow: 0 0 0 1px rgba(25,56,47,.35); }
.adm-new { width: 10px; height: 10px; margin-left: 8px; flex: none; border-radius: 50%; background: #e5533f; }
.adm-back { order: 3; margin-top: auto; padding: 9px 10px; border: 1px solid #e77b5d; border-radius: 6px; color: #ffb3a0; background: transparent; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.adm-main { min-height: 0; overflow-y: auto; padding: 26px 30px; }
.adm-main header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 18px; }
h1 { margin: 0; color: #19382f; font: 600 22px 'Space Grotesk', sans-serif; }
.adm-case-back { display: none; }
.adm-filters { display: flex; gap: 4px; padding: 3px; border: 1px solid #dfe6dc; border-radius: 6px; background: #fff; }
.adm-filters button { padding: 7px 12px; border: 0; border-radius: 4px; color: #617267; background: transparent; font: 600 12px 'DM Sans', sans-serif; cursor: pointer; }
.adm-filters button.on { color: #19382f; background: #c9ef74; }
.adm-error { margin: 0 0 14px; padding: 10px 12px; border-radius: 6px; color: #8a3a2e; background: #fde7e2; font-size: 13px; }
.adm-grid { display: grid; grid-template-columns: minmax(280px, 380px) 1fr; gap: 18px; align-items: start; }
.adm-list { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.adm-list button { display: grid; width: 100%; gap: 4px; padding: 12px 14px; border: 1px solid #e1e8df; border-radius: 8px; background: #fff; text-align: left; cursor: pointer; transition: border-color .15s, box-shadow .15s; font-family: inherit; }
.adm-list button:hover { border-color: #b7c9b3; }
.adm-list button.on { border-color: #7fae5a; box-shadow: 0 0 0 3px rgba(127,174,90,.16); }
.row1 { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; }
.row2 { color: #7d8b81; font-size: 11px; }
.row2 i { color: #4f7a5a; font-style: normal; font-weight: 700; }
.row3 { display: -webkit-box; overflow: hidden; color: #5d6d64; font-size: 12px; line-height: 1.45; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.chip { padding: 2px 8px; border-radius: 10px; font-size: 10px; font-weight: 700; }
.chip.new { color: #8a3a2e; background: #fde7e2; }
.reply-tag { width: fit-content; padding: 2px 8px; border-radius: 10px; color: #8a3a2e; background: #fde7e2; font-size: 11px; font-weight: 700; }
.r-bubble.r-bubble--member { background: #e8f1f5; }
.chip.progress { color: #7a5a12; background: #fff1c9; }
.chip.done { color: #1f5a45; background: #dff1e7; }
.adm-detail { padding: 22px; border: 1px solid #e1e8df; border-radius: 8px; background: #fff; }
.d-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.d-head h2 { margin: 0; color: #19382f; font: 600 18px 'Space Grotesk', sans-serif; }
.d-head p { margin: 3px 0 0; color: #7d8b81; font-size: 12px; }
.d-meta { margin: 14px 0 0; color: #7d8b81; font-size: 12px; }
.d-meta i { color: #4f7a5a; font-style: normal; font-weight: 700; }
.d-text { margin: 10px 0 0; padding: 14px; border-radius: 6px; background: #f6f9f3; font-size: 14px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.d-shots { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0 0; padding: 0; list-style: none; }
.d-shots button { display: block; width: 96px; height: 96px; padding: 0; border: 1px solid #dfe6dc; border-radius: 6px; overflow: hidden; background: #f3f6f1; cursor: zoom-in; }
.d-shots img { width: 100%; height: 100%; object-fit: cover; }
.adm-zoom { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; cursor: zoom-out; }
.adm-zoom img { max-width: min(96vw, 900px); max-height: 82svh; border-radius: 8px; object-fit: contain; background: #fff; }
.adm-zoom a { color: #dfe8e1; font-size: 13px; }
.d-block { display: grid; gap: 10px; margin-top: 18px; padding: 14px; border: 1px solid #e1e8df; border-radius: 8px; background: #fbfcfa; }
.t-seen { margin: 10px 0 0; font-size: 12px; font-weight: 700; }
.t-seen--some { color: #8a6a1a; }
.t-seen--many { color: #b3392b; }
.h-list { display: grid; gap: 2px; margin: 8px 0 0; padding: 0; list-style: none; }
.h-list li { display: grid; grid-template-columns: 78px 1fr auto; align-items: baseline; gap: 10px; padding: 8px 0; border-bottom: 1px solid #edf1ea; font-size: 13px; line-height: 1.4; }
.h-date { color: #8a978e; font-size: 12px; }
.h-what em { color: #8a978e; font-style: normal; font-size: 12px; }
.d-section { margin: 0; color: #19382f; font: 600 14px 'Space Grotesk', sans-serif; }
.why { margin-top: 14px; padding: 14px 16px; border: 1px solid #e1e8df; border-radius: 8px; background: #fbfcfa; font-size: 13px; line-height: 1.5; }
.why p { margin: 6px 0 0; }
.why small { display: block; margin-top: 4px; color: #8a978e; font-size: 12px; }
.why > button { margin-top: 10px; }
.lifted { margin: 12px 0 0; color: #2f6b4a; font-size: 13px; font-weight: 700; }
.why .d-actions { margin-top: 12px; }
.h-more { margin-top: 14px; border-top: 1px solid #edf1ea; }
.h-more summary { padding: 12px 0 4px; color: #19382f; font: 600 14px 'Space Grotesk', sans-serif; cursor: pointer; }
.h-more summary span { color: #8a978e; font-weight: 400; }
.d-sub { display: grid; gap: 10px; padding-top: 10px; border-top: 1px solid #e6ebe5; }
.d-sub:first-of-type { padding-top: 0; border-top: 0; }
.r-choice { display: flex; flex-wrap: wrap; gap: 6px 18px; }
.r-more { justify-self: start; padding: 0; border: 0; background: none; color: #2f6b4a; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.d-reply { display: grid; gap: 10px; margin-top: 16px; padding: 14px; border: 1px solid #e1e8df; border-radius: 8px; background: #fbfcfa; }
.r-bubble { padding: 12px 14px; border-radius: 8px; background: #eaf5dc; }
.r-bubble small { color: #5d7a56; font-size: 11px; }
.r-bubble p { margin: 6px 0 0; color: #23332d; font-size: 14px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.m-field { display: grid; gap: 6px; color: #66776c; font-size: 12px; font-weight: 700; }
.m-field textarea { padding: 10px 12px; border: 1px solid #dfe6dc; border-radius: 6px; background: #f8faf7; font: 14px/1.5 'DM Sans', sans-serif; resize: vertical; }
.m-note { margin: 0; color: #7d8b81; font-size: 12px; line-height: 1.5; }
.r-actions { display: flex; align-items: center; justify-content: flex-end; gap: 12px; }
.r-done--line { margin: 0; font-size: 13px; }
.r-done { margin-right: auto; color: #1f5a45; font-size: 12px; font-weight: 700; }
.r-btn { padding: 0; border: 0; background: none; font-family: inherit; cursor: pointer; }
.r-actions button { padding: 10px 14px; border: 0; border-radius: 5px; font: 700 13px 'DM Sans', sans-serif; cursor: pointer; }
.r-actions button:disabled { opacity: .5; cursor: not-allowed; }
.d-links { display: flex; flex-wrap: wrap; gap: 16px; margin-top: 14px; }
.r-mail { color: #2f6b4a; font-size: 12px; font-weight: 700; text-decoration: none; }
.r-mail:hover { text-decoration: underline; }
.d-warn { margin: 10px 0 0; color: #b3392b; font-size: 13px; font-weight: 700; line-height: 1.45; }
.d-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
.d-actions button { padding: 10px 14px; border: 0; border-radius: 5px; font: 700 13px 'DM Sans', sans-serif; cursor: pointer; }
.ghost { color: #4f5f56; background: #edf1ec; }
.primary { color: #19382f; background: #c9ef74; }
.adm-empty { padding: 28px; color: #7d8b81; font-size: 13px; text-align: center; }
.d-target { margin-top: 16px; padding: 14px; border: 1px solid #e1e8df; border-radius: 8px; background: #fbfcfa; }
.t-head { display: flex; align-items: center; gap: 12px; }
.t-head div { display: grid; flex: 1; }
.t-head small { color: #7d8b81; font-size: 11px; }
.t-avatar { display: grid; width: 38px; height: 38px; place-items: center; border-radius: 50%; color: #19382f; background: #c9ef74; font: 700 16px 'Space Grotesk', sans-serif; }
.chip.banned { color: #8a3a2e; background: #fde7e2; }
.t-reason { margin-top: 8px; }
.t-history { margin-top: 14px; }
.t-history h3 { margin: 0 0 6px; color: #66776c; font-size: 12px; }
.t-history ul { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; color: #4f5f56; font-size: 12px; }
.t-history li span { margin-right: 8px; color: #8a978e; }
.t-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; padding-top: 14px; border-top: 1px solid #e6ebe5; }
.t-actions button { padding: 9px 13px; border: 0; border-radius: 5px; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.t-actions button:disabled { opacity: .5; cursor: not-allowed; }
.warn { color: #7a5a12; background: #fff1c9; }
.danger-btn { color: #a64e43; background: #fdeeea; }
.adm-backdrop { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; padding: 16px; background: rgba(10,18,13,.55); }
.adm-modal { display: grid; gap: 14px; width: min(100%, 440px); padding: 18px; border-radius: 8px; background: #fff; box-shadow: 0 20px 60px rgba(0,0,0,.3); }
.adm-modal header { display: flex; align-items: center; justify-content: space-between; margin: 0; }
.adm-modal h2 { margin: 0; color: #19382f; font: 600 17px 'Space Grotesk', sans-serif; }
.adm-modal header button { border: 0; background: none; color: #68766f; font-size: 22px; cursor: pointer; }
.m-alert { margin: 0; padding: 10px 12px; border-radius: 6px; color: #8a3a2e; background: #fde7e2; font-size: 12px; line-height: 1.5; }
.m-durations { display: flex; gap: 8px; }
.m-pick { flex-wrap: wrap; }
.m-durations button { flex: 1; padding: 10px; border: 1px solid #dfe6dc; border-radius: 6px; color: #4f5f56; background: #f8faf7; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.m-durations button.on { border-color: #7fae5a; color: #19382f; background: #f1f9e4; box-shadow: 0 0 0 3px rgba(127,174,90,.16); }
.m-actions { display: flex; justify-content: flex-end; gap: 8px; }
.m-actions button { padding: 10px 16px; border: 0; border-radius: 5px; font: 700 13px 'DM Sans', sans-serif; cursor: pointer; }
.m-actions button:disabled { opacity: .5; cursor: not-allowed; }
.danger-solid { color: #fff; background: #c0493a; }
.adm-toast { position: fixed; z-index: 300; right: 22px; bottom: 22px; max-width: min(420px, calc(100vw - 32px)); line-height: 1.4; padding: 12px 16px; border-radius: 6px; color: #fff; background: #19382f; font-size: 13px; font-weight: 600; box-shadow: 0 10px 30px rgba(0,0,0,.25); }
@media (max-width: 860px) {
  /* Sur téléphone, c'est la page entière qui défile. */
  .adm { grid-template-columns: 1fr; grid-template-rows: none; align-content: start; height: auto; min-height: 100svh; overflow: visible; }
  .adm-side { overflow: visible; }
  .adm-main { overflow: visible; }
  .adm-grid { grid-template-columns: 1fr; }
  .adm-side { display: grid; grid-template-columns: 1fr auto; align-content: start; align-items: center; gap: 22px 10px; padding: 16px 14px 18px; }
  .row3 { display: block; overflow: visible; -webkit-line-clamp: unset; }
  .adm-back { order: 0; grid-column: 2; grid-row: 1; margin: 0; padding: 7px 10px; white-space: nowrap; }
  .adm-side nav { grid-column: 1 / -1; grid-row: 2; display: flex; gap: 4px; }
  .adm-side nav { flex-wrap: wrap; overflow: visible; }
  .adm-side nav button { flex: 1 1 auto; min-width: 0; justify-content: center; padding: 9px 7px; font-size: 12px; white-space: nowrap; }
  .h-list li { grid-template-columns: 1fr auto; }
  .h-date { grid-column: 1 / -1; }
  .adm-side nav .dot { width: 7px; height: 7px; margin-right: 5px; }
  .adm-side nav b { min-width: 16px; margin-left: 4px; padding: 0 4px; font-size: 10px; }
  .adm-main { padding: 18px 14px; }
  /* Une seule chose à l'écran : la liste, ou le cas ouvert sur sa propre page. */
  .adm:not(.adm--case) .adm-detail { display: none; }
  .adm--case .adm-side, .adm--case .adm-main > header, .adm--case .adm-list { display: none; }
  .adm--case .adm-main { padding-top: 12px; }
  .adm-case-back { display: inline-flex; margin-bottom: 12px; padding: 9px 12px; border: 0; border-radius: 6px; color: #19382f; background: #e6efe0; font: 700 13px 'DM Sans', sans-serif; cursor: pointer; }
  /* Le titre de la section au-dessus, les filtres dessous, pareil pour toutes les sections. */
  .adm-main header { flex-direction: column; align-items: stretch; gap: 10px; }
  .adm-filters { justify-content: space-between; }
  .adm-filters button { flex: 1 1 auto; padding: 8px 6px; }
}
</style>

<style>
/* Mode sombre de l'espace admin (le style de base est clair). */
html[data-theme="dark"] .adm { color:#e7eee8; background:#121916 }
html[data-theme="dark"] .adm-side { background:#16241f }
html[data-theme="dark"] .adm h1,
html[data-theme="dark"] .adm .d-head h2,
html[data-theme="dark"] .adm .d-section,
html[data-theme="dark"] .adm .adm-main header h1 { color:#e7eee8 }
html[data-theme="dark"] .adm .adm-filters { border-color:#34423a; background:#1b2420 }
html[data-theme="dark"] .adm .adm-filters button { color:#a4b0a7 }
html[data-theme="dark"] .adm .adm-filters button.on { color:#19382f; background:#c9ef74 }
html[data-theme="dark"] .adm .adm-error { color:#f3b7ab; background:#4a2824 }
html[data-theme="dark"] .adm .adm-list button { border-color:#34423a; color:#e7eee8; background:#1b2420 }
html[data-theme="dark"] .adm .adm-list button:hover { border-color:#587a63 }
html[data-theme="dark"] .adm .adm-list button.on { border-color:#7fae5a; box-shadow:0 0 0 3px rgba(127,174,90,.22) }
html[data-theme="dark"] .adm .row2,
html[data-theme="dark"] .adm .d-head p,
html[data-theme="dark"] .adm .d-meta,
html[data-theme="dark"] .adm .m-note,
html[data-theme="dark"] .adm .adm-empty,
html[data-theme="dark"] .adm .t-head small,
html[data-theme="dark"] .adm .t-history h3 { color:#a4b0a7 }
html[data-theme="dark"] .adm .row2 i,
html[data-theme="dark"] .adm .d-meta i,
html[data-theme="dark"] .adm .r-more,
html[data-theme="dark"] .adm .r-mail { color:#a9d98a }
html[data-theme="dark"] .adm .row3,
html[data-theme="dark"] .adm .t-history ul { color:#c5d2c8 }
html[data-theme="dark"] .adm .chip.new,
html[data-theme="dark"] .adm .reply-tag,
html[data-theme="dark"] .adm .chip.banned { color:#f3b0a2; background:#4a2824 }
html[data-theme="dark"] .adm .chip.progress { color:#f0d58a; background:#4a3d17 }
html[data-theme="dark"] .adm .chip.done { color:#a8e0c4; background:#1f3f31 }
html[data-theme="dark"] .adm .adm-detail { border-color:#34423a; background:#1b2420 }
html[data-theme="dark"] .adm .d-text { color:#e7eee8; background:#222d27 }
html[data-theme="dark"] .adm .d-shots button { border-color:#34423a; background:#222d27 }
html[data-theme="dark"] .adm .d-block,
html[data-theme="dark"] .adm .d-reply,
html[data-theme="dark"] .adm .d-target { border-color:#34423a; background:#202a25 }
html[data-theme="dark"] .adm .d-sub,
html[data-theme="dark"] .adm .t-actions { border-color:#2f3d35 }
html[data-theme="dark"] .adm .h-list li { border-color:#2f3d35 }
html[data-theme="dark"] .adm .why { border-color:#34423a; background:#202a25 }
html[data-theme="dark"] .adm .h-more { border-color:#2f3d35 }
html[data-theme="dark"] .adm .lifted { color:#a9d98f }
html[data-theme="dark"] .adm .h-more summary { color:#e7eee8 }
html[data-theme="dark"] .adm .h-date,
html[data-theme="dark"] .adm .h-what em,
html[data-theme="dark"] .adm .t-history li span { color:#8fa096 }
html[data-theme="dark"] .adm .r-bubble { background:#28381f }
html[data-theme="dark"] .adm .r-bubble.r-bubble--member { background:#1f323a }
html[data-theme="dark"] .adm .r-bubble small { color:#a9c98f }
html[data-theme="dark"] .adm .r-bubble p { color:#e7eee8 }
html[data-theme="dark"] .adm .m-field { color:#b6c3b9 }
html[data-theme="dark"] .adm .m-field textarea,
html[data-theme="dark"] .adm-backdrop .m-field textarea,
html[data-theme="dark"] .adm-backdrop textarea { border-color:#34423a; color:#e7eee8; background:#222d27 }
html[data-theme="dark"] .adm .r-done { color:#a8e0c4 }
html[data-theme="dark"] .adm .d-warn,
html[data-theme="dark"] .adm .t-seen--many { color:#ff9c8b }
html[data-theme="dark"] .adm .t-seen--some { color:#e8c56a }
html[data-theme="dark"] .adm .ghost,
html[data-theme="dark"] .adm-backdrop .ghost { color:#e1ece3; background:#2f4237 }
html[data-theme="dark"] .adm .primary,
html[data-theme="dark"] .adm-backdrop .primary { color:#19382f; background:#c9ef74 }
html[data-theme="dark"] .adm .warn { color:#f0d58a; background:#4a3d17 }
html[data-theme="dark"] .adm .danger-btn { color:#f3b0a2; background:#4a2824 }
html[data-theme="dark"] .adm .adm-case-back { color:#e7eee8; background:#26332b }
html[data-theme="dark"] .adm-backdrop .adm-modal { color:#e7eee8; background:#1b2420 }
html[data-theme="dark"] .adm-backdrop .adm-modal h2 { color:#e7eee8 }
html[data-theme="dark"] .adm-backdrop .adm-modal header button { color:#a4b0a7 }
html[data-theme="dark"] .adm-backdrop .m-alert { color:#f3b7ab; background:#4a2824 }
html[data-theme="dark"] .adm-backdrop .m-durations button { border-color:#34423a; color:#c5d2c8; background:#222d27 }
html[data-theme="dark"] .adm-backdrop .m-durations button.on { border-color:#7fae5a; color:#e7eee8; background:#25331f }
</style>
