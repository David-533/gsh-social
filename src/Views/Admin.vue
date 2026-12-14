<script setup>
import AdminAnnouncements from "../components/AdminAnnouncements.vue";
import AdminMaintenance from "../components/AdminMaintenance.vue";
import AdminMembers from "../components/AdminMembers.vue";
import AdminUpdate from "../components/AdminUpdate.vue";
import { checkForUpdate, updateAvailable, watchForUpdate } from "../services/appUpdate";
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { signOut } from "firebase/auth";
import { useUserStore } from "../stores/userStore";
import { auth } from "../firebase";
import { applySanction, retractSanction, findMemberByPseudo, getMemberJoined, getMemberPseudo, getModerationHistory, liftSanction, markReportNotified, resolvePostLink, sendAskMore, sendFollowUp, sendReply, sendStaffMessage, setItemStatus, subscribeDecidedCases, subscribeReports, subscribeSanction, subscribeSupportMessages } from "../services/adminService";
import { STATUS_LABELS, buildPeople, countNew, firstSectionToHandle, matchesFilter, reportItem, supportItem } from "../utils/adminItems";
import { joinedText } from "../utils/members";

const router = useRouter();
// La vignette des membres n’existe pas ici : c’est l’espace admin qui surveille les nouvelles versions.
onMounted(watchForUpdate);
const userStore = useUserStore();
async function logout() {
  await signOut(auth);
  userStore.logout();
  await router.push("/login");
}
const PAGES = [{ id: "inbox", label: "À traiter", icon: "inbox" }, { id: "members", label: "Membres", icon: "users" }, { id: "site", label: "Le site", icon: "site" }];
// Les catégories de la file : chaque message ou signalement arrive dans la sienne.
const TYPES = [
  { id: "Signalements", label: "Signalements", icon: "flag", tone: "red" },
  { id: "Sanctionnés", label: "Sanctionnés", icon: "shield", tone: "amber" },
  { id: "Bug", label: "Bugs", icon: "bug", tone: "blue" },
  { id: "Question", label: "Questions", icon: "ask", tone: "green" },
  { id: "Autre", label: "Autres", icon: "other", tone: "grey" },
];
const ICONS = {
  inbox: '<path d="M4 4h16v16H4zM4 13h5l1 3h4l1-3h5"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.5 2.5-5.5 6-5.5s6 2 6 5.5M16 5a3.5 3.5 0 0 1 0 6.5M18 15c2 .8 3 2.5 3 5"/>',
  site: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18-3-3-3-15 0-18z"/>',
  out: '<path d="M15 17l5-5-5-5M20 12H9M12 4H5v16h7"/>',
  flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  bug: '<path d="M12 7a4 4 0 0 1 4 4v4a4 4 0 0 1-8 0v-4a4 4 0 0 1 4-4zM9 7a3 3 0 0 1 6 0M4 12h4M16 12h4M5 19l3-3M19 19l-3-3"/>',
  ask: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>',
  other: '<path d="M4 5h16v11H9l-5 4z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
};
// Réponses prêtes : elles remplissent la zone d'écriture, que l'on peut encore modifier avant d'envoyer.
const QUICK = {
  Bug: [["On regarde", "merci de nous l’avoir signalé, nous regardons ça."], ["C’est corrigé", "bonne nouvelle : c’est corrigé, tu peux réessayer."]],
  Question: [["Je vérifie", "bonne question, je vérifie et je te réponds vite."], ["Avec plaisir", "avec plaisir, n’hésite pas si tu as une autre question."]],
  Signalements: [["Merci", "merci de nous avoir prévenus."], ["On s’en occupe", "nous avons regardé la situation et nous allons agir."]],
  Sanctionnés: [["J’ai bien lu", "merci d’avoir pris le temps de t’expliquer, j’ai bien lu ton message."], ["Sanction maintenue", "après relecture, la sanction reste en place jusqu’à la date prévue."]],
  Autre: [["Merci", "merci pour ton message."]],
};
const MOTIFS = ["Propos insultants", "Contenu choquant", "Spam"];
const page = ref("inbox");
// Sur téléphone : la feuille ouverte en bas ("person" ou "decide") et l'onglet affiché dans « Le site ».
const sheet = ref("");
const sitePart = ref("Annonce");
const SITE_PARTS = ["Annonce", "Maintenance", "Mise à jour"];
const tab = ref("Signalements");
const filter = ref("new");
const search = ref("");
const searchInput = ref(null);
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
const list = computed(() => {
  const term = search.value.trim().toLocaleLowerCase("fr-FR");
  return items.value.filter(item => item.section === tab.value && matchesFilter(item, filter.value) && item.pseudo.toLocaleLowerCase("fr-FR").includes(term));
});
const selected = computed(() => items.value.find(item => item.key === selectedKey.value) || null);
const count = section => countNew(items.value, section);
const totalNew = computed(() => TYPES.reduce((total, type) => total + count(type.id), 0));

const flash = text => {
  toast.value = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.value = ""; }, 4000);
};
const warnOpen = ref(false);
const selectFirst = () => { selectedKey.value = list.value[0]?.key ?? null; replyText.value = ""; detailOpen.value = false; warnOpen.value = false; sheet.value = ""; };
// La personne dont la fiche est ouverte dans « Membres » : { uid, name, joined }.
const member = ref(null);
const selectedPersonId = computed(() => member.value?.uid || null);
// Tant qu'on n'a rien choisi, la page s'ouvre sur la première catégorie qui a quelque chose à traiter.
let chosen = false;
const selectTab = next => {
  chosen = true;
  tab.value = next;
  selectFirst();
};
const openPage = next => { checkForUpdate(); page.value = next; search.value = ""; detailOpen.value = false; sheet.value = ""; };
const pickMember = person => { member.value = person; detailOpen.value = true; window.scrollTo({ top: 0 }); };
const selectFilter = next => { filter.value = next; selectFirst(); };
// Quand le cas ouvert sort du filtre affiché (passé « En cours » ou « Traité »), le panneau passe au cas suivant.
watch(list, value => { if (selectedKey.value && !value.some(item => item.key === selectedKey.value)) selectFirst(); });
const pick = item => { selectedKey.value = item.key; replyText.value = ""; warnOpen.value = false; sheet.value = ""; detailOpen.value = true; window.scrollTo({ top: 0 }); };
const backToList = () => { checkForUpdate(); detailOpen.value = false; sheet.value = ""; };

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
// Le reste (motif, anciennes décisions, autres signalements) se lit dans la fiche (Membres).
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
const openPersonFile = async (uid, name) => {
  openPage("members");
  member.value = { uid, name, joined: 0 };
  detailOpen.value = true;
  window.scrollTo({ top: 0 });
  const joined = await getMemberJoined(uid);
  if (member.value?.uid === uid) member.value = { ...member.value, joined };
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
  if (!item || item.kind !== "staff" || text.length < 3 || sending.value || item.reply) return;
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
const targetTemplate = item => `Bonjour${item.targetName ? " " + item.targetName : ""}, nous t’écrivons car un signalement a été fait à propos de ${item.targetType === "post" ? "l’une de tes publications" : item.targetType === "circle" ? "l’un de tes messages dans un cercle" : "ton profil"}. Nous voulons que le cercle reste un endroit agréable pour tout le monde, et nous comptons sur toi pour ça. Si tu penses qu’il y a un malentendu ou si tu veux en parler, écris-nous depuis Paramètres, Aide : nous t’écouterons.`;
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
  if (link) { const target = router.resolve(link); router.push({ path: target.path, query: { ...target.query, staff: "1" } }); } else flash("Cette publication n’existe plus.");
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

// ---- Les personnes signalées ou sanctionnées, et leur fiche ----
const sanctionedIds = ref([]);
const people = computed(() => {
  const reported = buildPeople(items.value, names);
  const known = new Set(reported.map(person => person.uid));
  const others = sanctionedIds.value.filter(uid => !known.has(uid)).map(uid => ({ uid, name: names[uid] || "Membre", count: 0, reports: [], last: "", level: "progress", summary: "Sanction depuis un message au staff" }));
  return [...reported, ...others];
});
const selectedPerson = computed(() => {
  if (!member.value) return null;
  const known = people.value.find(person => person.uid === member.value.uid);
  return { count: 0, reports: [], ...known, uid: member.value.uid, name: known?.name && known.name !== "Membre" ? known.name : member.value.name };
});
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
// Le pseudo du signalé peut arriver après l'ouverture du cas.
watch(() => selected.value?.targetName, name => { if (name && selected.value?.kind === "report" && target.value) target.value = { ...target.value, pseudo: name }; });
onBeforeUnmount(() => stopSanction?.());

const openModal = kind => { sheet.value = ""; modal.value = kind; reason.value = ""; };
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
// La personne visée : celle de la fiche ouverte dans « Membres ».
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

// La colonne « personne » d'un cas : le signalé pour un signalement, la personne qui écrit pour un message.
const panelUid = computed(() => selected.value?.userId || "");
const panelName = computed(() => (selected.value?.kind === "report" ? selected.value.targetName || "Membre" : selected.value?.pseudo || "Membre"));
const panelSanction = ref(null);
const panelJoined = ref(0);
let stopPanel = null;
watch(panelUid, async uid => {
  stopPanel?.(); stopPanel = null;
  panelSanction.value = null; panelJoined.value = 0;
  if (!uid) return;
  stopPanel = subscribeSanction(uid, value => { panelSanction.value = value; });
  const joined = await getMemberJoined(uid);
  if (panelUid.value === uid) panelJoined.value = joined;
});
onBeforeUnmount(() => stopPanel?.());
const reportsOf = uid => items.value.filter(item => item.kind === "report" && item.userId === uid).length;

const quickReplies = computed(() => QUICK[selected.value?.section] || []);
const useQuick = (zone, text) => {
  const full = `${hello()}, ${text}`;
  if (zone === "reply") replyText.value = full; else drafts.extra = full;
};
const sendExtra = () => {
  if (selected.value) sendMessage({ slot: showExtra.value === "close" ? "extra" : "ask", uid: selected.value.userId });
};

// Clavier : ↑ ↓ changent de message, « / » va à la recherche, Échap ferme une fenêtre. (Ctrl + Entrée envoie depuis la zone d'écriture.)
const onKey = event => {
  if (event.key === "Escape") { sheet.value = ""; modal.value = null; retractOpen.value = false; zoomShot.value = ""; return; }
  if (page.value !== "inbox" || modal.value || zoomShot.value || event.ctrlKey || event.metaKey || event.altKey) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
  if (event.key === "/") { event.preventDefault(); searchInput.value?.focus(); return; }
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  const index = list.value.findIndex(item => item.key === selectedKey.value);
  const next = list.value[index + (event.key === "ArrowDown" ? 1 : -1)];
  if (!next) return;
  event.preventDefault();
  selectedKey.value = next.key; replyText.value = ""; warnOpen.value = false;
};
onMounted(() => window.addEventListener("keydown", onKey));
onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
watch(search, () => { if (page.value === "inbox") selectFirst(); });

const received = { support: false, reports: false };
const onData = () => {
  if (!chosen && received.support && received.reports) {
    chosen = true;
    tab.value = firstSectionToHandle(items.value, TYPES.map(type => type.id));
    selectFirst();
  } else if (!selectedKey.value) selectFirst();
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
    subscribeSupportMessages(docs => { received.support = true; supportDocs.value = docs; loading.value = false; onData(); }, onError),
    subscribeReports(docs => { received.reports = true; reportDocs.value = docs; loadNames(docs); loading.value = false; onData(); }, onError),
  ];
});
onBeforeUnmount(() => { unsubscribers.forEach(stop => stop()); clearTimeout(toastTimer); });
</script>

<template>
  <div class="adm" :class="{ 'adm--case': detailOpen, 'adm--inbox': page === 'inbox' }">
    <aside class="adm-side">
      <div class="adm-brand"><span>a</span> Animecle <small class="adm-tag">Admin</small></div>
      <nav>
        <button v-for="entry in PAGES" :key="entry.id" type="button" :class="{ on: page === entry.id }" @click="openPage(entry.id)">
          <svg viewBox="0 0 24 24" aria-hidden="true" v-html="ICONS[entry.icon]"></svg>{{ entry.label }}
          <b v-if="entry.id === 'inbox' && totalNew">{{ totalNew }}</b>
          <em v-if="entry.id === 'site' && updateAvailable" aria-label="Nouvelle version"></em>
        </button>
      </nav>
      <button type="button" class="adm-logout adm-member" @click="router.push('/home')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg>Mon espace membre</button>
      <button type="button" class="adm-logout" @click="logout"><svg viewBox="0 0 24 24" aria-hidden="true" v-html="ICONS.out"></svg>Se déconnecter</button>
    </aside>

    <main class="adm-main">
      <header class="adm-head">
        <div class="adm-title">
          <div>
            <div class="adm-brand adm-brand-mob"><span>a</span> Animecle <small class="adm-tag">Admin</small></div>
            <h1>{{ PAGES.find(entry => entry.id === page).label }}</h1>
            <span class="adm-sub">{{ page === "inbox" ? (totalNew ? totalNew + (totalNew > 1 ? " nouveaux" : " nouveau") : "Rien de nouveau") : page === "members" ? "Les comptes inscrits" : "Ce que voient les membres" }}</span>
          </div>
          <button type="button" class="adm-out" aria-label="Mon espace membre" @click="router.push('/home')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg></button>
          <button type="button" class="adm-out" aria-label="Se déconnecter" @click="logout"><svg viewBox="0 0 24 24" aria-hidden="true" v-html="ICONS.out"></svg></button>
        </div>
        <template v-if="page === 'inbox'">
          <label class="adm-search">
            <svg viewBox="0 0 24 24" aria-hidden="true" v-html="ICONS.search"></svg>
            <input ref="searchInput" v-model="search" type="search" placeholder="Chercher un pseudo" aria-label="Chercher un pseudo" />
            <kbd>/</kbd>
          </label>
          <div class="adm-filters">
            <button v-for="f in ['new', 'progress', 'done']" :key="f" type="button" :class="{ on: filter === f }" @click="selectFilter(f)">{{ STATUS_LABELS[f] }}</button>
          </div>
        </template>
      </header>

      <p v-if="error" class="adm-error" role="alert">{{ error }}</p>

      <div v-if="page === 'site'" class="adm-site-tabs">
        <button v-for="part in SITE_PARTS" :key="part" type="button" :class="{ on: sitePart === part }" :aria-pressed="sitePart === part" @click="sitePart = part">{{ part }}<em v-if="part === 'Mise à jour' && updateAvailable" aria-label="Nouvelle version"></em></button>
      </div>
      <div v-if="page === 'site'" class="adm-site">
        <section :class="{ on: sitePart === 'Annonce' }"><h2>Annonce</h2><AdminAnnouncements /></section>
        <section :class="{ on: sitePart === 'Maintenance' }"><h2>Maintenance</h2><AdminMaintenance /></section>
        <section :class="{ on: sitePart === 'Mise à jour' }"><h2>Mise à jour</h2><AdminUpdate /></section>
      </div>

      <div v-else-if="page === 'members'" class="adm-members">
        <AdminMembers :people="people" :selected="member?.uid || ''" @pick="pickMember" @first="member = $event" />
        <section v-if="selectedPerson" class="adm-box adm-file">
          <button type="button" class="adm-case-back" @click="backToList">← Retour à la liste</button>
          <span class="adm-avatar">{{ (selectedPerson.name || "?")[0].toUpperCase() }}</span>
          <h2>{{ selectedPerson.name }}</h2>
          <p class="adm-muted">{{ joinedText(member.joined) }}</p>
          <router-link class="adm-link" :to="{ path: '/profil/' + selectedPerson.uid, query: { staff: '1' } }">Voir le profil</router-link>
          <div class="fact">
            <small>En ce moment</small>
            <template v-if="describeSanction(personSanction)">
              <span class="badge bad">{{ describeSanction(personSanction) }}</span>
              <p><strong>{{ personSanction.kind === "banned" ? "Bannissement" : "Suspension" }}</strong> : « {{ personSanction.reason }} »</p>
              <div class="adm-actions">
                <button type="button" class="btn main" :disabled="busyModal" @click="lift">Lever la sanction</button>
                <button v-if="retractable.length" type="button" class="btn" @click="openRetract">C’était une erreur</button>
              </div>
            </template>
            <span v-else class="badge ok">Aucune sanction en cours</span>
          </div>
          <details v-if="selectedPerson.count" :key="'reports-' + selectedPerson.uid">
            <summary>Signalements reçus ({{ selectedPerson.count }})</summary>
            <p v-for="report in selectedPerson.reports" :key="report.key"><span>{{ report.date }}</span>{{ report.text.replace(/^Motif : /, "").split(".")[0] }}, par {{ report.reporterName || "un membre" }}</p>
          </details>
          <details v-if="pastSanctions.length" :key="'past-' + selectedPerson.uid">
            <summary>Anciennes sanctions ({{ pastSanctions.length }})</summary>
            <p v-for="entry in pastSanctions" :key="entry.id"><span>{{ logDate(entry.createdAt) }}</span>{{ LOG_LABELS[entry.kind] }}<template v-if="entry.reason"> : {{ entry.reason }}</template><template v-if="entry.end"> · {{ entry.end }}</template></p>
            <!-- Sans sanction en cours, la correction d'une erreur passée reste possible ici, sans bouton en évidence. -->
            <button v-if="!describeSanction(personSanction) && retractable.length" type="button" class="adm-link" @click="openRetract">Une de ces sanctions était une erreur ?</button>
          </details>
        </section>
      </div>

      <template v-else>
        <div class="adm-tiles">
          <button v-for="type in TYPES" :key="type.id" type="button" :class="['tile', { on: tab === type.id }]" :aria-pressed="tab === type.id" @click="selectTab(type.id)">
            <span :class="['ic', type.tone]"><svg viewBox="0 0 24 24" aria-hidden="true" v-html="ICONS[type.icon]"></svg></span>
            <strong :class="{ hot: count(type.id) }">{{ count(type.id) }}</strong>
            <span class="tile-name">{{ type.label }}</span>
          </button>
        </div>

        <div v-if="loading || !list.length" class="adm-box adm-empty">
          <strong>{{ loading ? "Chargement…" : search ? "Aucun pseudo ne correspond" : filter === "new" ? "Rien à traiter ici ✓" : "Aucun message ici" }}</strong>
          <span v-if="!loading">{{ search ? "Efface la recherche pour tout revoir." : "Les chiffres des cases montrent où il y a du nouveau." }}</span>
        </div>

        <div v-else class="adm-cols">
          <ul class="adm-box adm-queue">
            <li v-for="item in list" :key="item.key">
              <button type="button" :class="{ on: item.key === selectedKey }" @click="pick(item)">
                <span class="adm-av" aria-hidden="true">{{ (item.targetName || item.pseudo)[0].toUpperCase() }}</span>
                <span class="q-top"><strong>{{ item.pseudo }}</strong><time>{{ item.date }}</time></span>
                <span v-if="item.needsReply" class="badge bad">↩ Réponse du membre</span>
                <span class="q-text">{{ item.text }}</span>
              </button>
            </li>
          </ul>

          <template v-if="selected">
            <section class="adm-box adm-work">
              <header>
                <button type="button" class="adm-case-back" @click="backToList">← Liste</button>
                <div>
                  <h2>{{ selected.pseudo }}</h2>
                  <p>{{ selected.category }} · {{ selected.date }} · {{ selected.kind === "staff" ? "via le formulaire" : "signalement d’un membre" }}</p>
                </div>
                <span :class="['badge', selected.status === 'done' ? 'ok' : selected.status === 'progress' ? 'wait' : 'bad']">{{ STATUS_LABELS[selected.status] }}</span>
              </header>

              <button v-if="panelUid" type="button" class="adm-fiche" @click="sheet = 'person'">
                <span class="adm-av" aria-hidden="true">{{ panelName[0].toUpperCase() }}</span>
                <span>
                  <strong>Fiche de {{ panelName }}</strong>
                  <small :class="{ hot: otherReports || describeSanction(panelSanction) }">{{ describeSanction(panelSanction) || "Aucune sanction" }} · {{ reportsOf(panelUid) }} signalement{{ reportsOf(panelUid) > 1 ? "s" : "" }}<template v-if="selected.aboutPseudo"> · concerne {{ selected.aboutPseudo }}</template></small>
                </span>
                <span aria-hidden="true">›</span>
              </button>
              <button v-else type="button" class="adm-fiche" @click="sheet = 'person'"><span></span><span><strong>Informations</strong><small>Compte inconnu</small></span><span aria-hidden="true">›</span></button>

              <div class="thread">
                <p v-if="isAppeal && sanctionOver" class="badge ok">✓ {{ sanctionOver }}</p>
                <div v-if="isAppeal && selected.userId" class="quote">
                  <small>La plainte de la victime</small>
                  <template v-if="victimReport">
                    <p>{{ victimWords }}</p>
                    <small>{{ victimReport.reporterName || "un membre" }} · {{ victimReport.date }}</small>
                  </template>
                  <p v-else>Aucune plainte liée à cette sanction.</p>
                  <button type="button" class="adm-link" @click="openPersonFile(selected.userId, selected.pseudo)">Voir sa fiche dans Membres →</button>
                </div>

                <div class="bubble">{{ selected.text }}</div>
                <ul v-if="selected.screenshots?.length" class="shots" aria-label="Captures d’écran jointes">
                  <li v-for="(url, index) in selected.screenshots" :key="url"><button type="button" @click="zoomShot = url"><img :src="url" :alt="'Capture d’écran ' + (index + 1)" loading="lazy" /></button></li>
                </ul>
                <button v-if="selected.kind === 'report' && selected.targetType === 'post'" type="button" class="adm-link" @click="openPost(selected)">Voir la publication signalée</button>

                <template v-if="selected.kind === 'staff'">
                  <div v-if="selected.reply" class="bubble me">
                    <small>Ta réponse · {{ selected.replyDate }}</small>{{ selected.reply }}
                  </div>
                  <div v-if="selected.memberReply" class="bubble">
                    <small>Réponse de {{ selected.pseudo }} · {{ selected.memberReplyDate }}</small>{{ selected.memberReply }}
                  </div>
                  <div v-for="(entry, index) in selected.more" :key="index" :class="['bubble', { me: entry.from !== 'me' }]">
                    <small>{{ entry.from === "me" ? "Réponse de " + selected.pseudo : "Ta demande d’infos" }} · {{ entry.date }}</small>{{ entry.text }}
                  </div>
                  <div v-if="selected.followUp" class="bubble me">
                    <small>Ton message de suite · {{ selected.followUpDate }}</small>{{ selected.followUp }}
                  </div>
                </template>

                <div v-if="recipients.length" class="people-forms">
                  <h3>Prévenir les personnes</h3>
                  <template v-for="recipient in recipients" :key="recipient.slot">
                    <p v-if="recipient.done" class="badge ok">✓ {{ recipient.doneLabel }}</p>
                    <div v-else>
                      <label class="m-field">{{ recipient.label }}
                        <textarea v-model="drafts[recipient.slot]" rows="3" maxlength="1000" :placeholder="draftExample(recipient.slot)" @keydown.ctrl.enter.prevent="sendMessage(recipient)"></textarea>
                      </label>
                      <button type="button" class="btn main" :disabled="drafts[recipient.slot].trim().length < 3 || sendingTo === recipient.slot" @click="sendMessage(recipient)">{{ sendingTo === recipient.slot ? "Envoi…" : "Envoyer" }}</button>
                    </div>
                  </template>
                  <p class="m-note">Ces messages arrivent dans « Mes échanges avec le staff », avec une notification dans la cloche.</p>
                </div>
              </div>

              <div class="foot">
                <template v-if="selected.kind === 'staff'">
                  <template v-if="!selected.reply && !appealClosed">
                    <div class="chips"><button v-for="[label, text] in quickReplies" :key="label" type="button" @click="useQuick('reply', text)">{{ label }}</button></div>
                    <div class="compose">
                      <textarea v-model="replyText" rows="2" maxlength="1000" :aria-label="'Message pour ' + selected.pseudo" :placeholder="replyExample" @keydown.ctrl.enter.prevent="reply"></textarea>
                      <div class="adm-actions">
                        <button type="button" class="btn main" aria-label="Envoyer la réponse" :disabled="replyText.trim().length < 3 || sending" @click="reply"><span class="txt-send">{{ sending ? "Envoi…" : "Envoyer la réponse" }} <kbd>Ctrl ↵</kbd></span><svg class="ico-send" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-8-6 16-3-6z" /></svg></button>
                      </div>
                    </div>
                    <p class="m-note">{{ selected.section === "Bug" ? "Le bug reste « En cours » jusqu’à ce que tu préviennes que c’est corrigé." : "La personne la reçoit dans « Mes échanges avec le staff »." }}</p>
                  </template>
                  <template v-else-if="selected.userId && !selected.followUp && !appealClosed && (selected.section === 'Bug' || selected.memberReply)">
                    <p v-if="selected.waitingMember" class="m-note">En attente de la réponse de {{ selected.pseudo }}. Le cas reste « En cours ».</p>
                    <div v-if="!showExtra" class="adm-actions">
                      <button v-if="selected.memberReply && !selected.waitingMember" type="button" class="btn" @click="showExtra = 'ask'">Demander plus d’infos</button>
                      <button v-if="selected.memberReply && !selected.waitingMember && !isAppeal" type="button" class="btn" @click="openWork">Prévenir qu’on s’en occupe</button>
                      <button v-if="isAppeal && followChoice" type="button" class="btn main" @click="closeDiscussion">Clore la discussion</button>
                      <button v-if="!isAppeal" type="button" class="btn main" @click="showExtra = 'close'">{{ selected.memberReply ? "Répondre et clore le cas" : "Prévenir que c’est corrigé" }}</button>
                    </div>
                    <template v-else>
                      <div class="chips"><button v-for="[label, text] in quickReplies" :key="label" type="button" @click="useQuick('extra', text)">{{ label }}</button></div>
                      <label class="m-field">{{ showExtra === "work" ? "Ton message pour " + selected.pseudo : showExtra === "ask" ? "Ta demande d’infos pour " + selected.pseudo : selected.memberReply ? "Ta réponse à " + selected.pseudo : "Message « c’est corrigé » pour " + selected.pseudo }}
                        <textarea v-model="drafts.extra" rows="2" maxlength="1000" :placeholder="extraExample" @keydown.ctrl.enter.prevent="sendExtra"></textarea>
                      </label>
                      <div class="adm-actions">
                        <button type="button" class="btn main" :disabled="drafts.extra.trim().length < 3 || sendingTo === 'extra' || sendingTo === 'ask'" @click="sendExtra">{{ sendingTo === "extra" || sendingTo === "ask" ? "Envoi…" : "Envoyer" }} <kbd>Ctrl ↵</kbd></button>
                        <button type="button" class="btn" @click="showExtra = ''">Annuler</button>
                      </div>
                      <p class="m-note">{{ showExtra !== "close" ? "Le cas reste « En cours » : " + selected.pseudo + " peut répondre une fois." : "Le cas passe en « Traité »." }}</p>
                    </template>
                  </template>
                </template>

                <div class="bar">
                <button v-if="target && selected.status !== 'done'" type="button" class="btn adm-decide" @click="sheet = 'decide'">Décision…</button>
                <div v-if="target && selected.status !== 'done'" :class="['decide', { open: sheet === 'decide' }]">
                  <small>Décision sur {{ target.pseudo }}</small>
                  <button type="button" class="btn" @click="openModal('dismiss')">Classer sans suite</button>
                  <button type="button" class="btn" @click="openModal('warn')">Avertir</button>
                  <button type="button" class="btn danger" @click="openModal('suspend')">Suspendre</button>
                  <button type="button" class="btn danger" @click="openModal('ban')">Bannir</button>
                </div>

                <p v-if="appealClosed" class="m-note wide">Discussion close : la personne ne peut plus répondre dans ce message.</p>
                <template v-if="selected.status === 'new' || selected.status === 'done' || canMarkDone || (isAppeal && !appealClosed && !followChoice)">
                  <button v-if="isAppeal && !appealClosed && !followChoice" type="button" class="btn" @click="closeDiscussion">Clore la discussion</button>
                  <button v-if="selected.status === 'new'" type="button" class="btn" @click="setStatus('progress')">Mettre « En cours »</button>
                  <button v-if="canMarkDone" type="button" class="btn main" @click="setStatus('done')">Marquer comme traité</button>
                  <button v-if="selected.status === 'done'" type="button" class="btn" @click="setStatus('progress')">Rouvrir</button>
                </template>
                </div>
                <p v-if="selected.status !== 'done' && missingNow.length" class="warning">Avant de marquer « Traité », il reste à {{ joinSteps(missingNow) }}.</p>
              </div>
            </section>

            <div v-if="sheet" class="adm-shade" @click="sheet = ''"></div>
            <section :class="['adm-box', 'adm-person', { open: sheet === 'person' }]">
              <template v-if="panelUid">
                <span class="adm-avatar">{{ panelName[0].toUpperCase() }}</span>
                <h3>{{ panelName }}</h3>
                <p class="adm-muted">{{ selected.kind === "report" ? "Personne signalée" : selected.email }}</p>
                <p class="adm-muted">{{ joinedText(panelJoined) }}</p>
                <div class="fact">
                  <small>Compte</small>
                  <span :class="['badge', describeSanction(panelSanction) ? 'bad' : 'ok']">{{ describeSanction(panelSanction) || "Aucune sanction" }}</span>
                </div>
                <div class="fact"><small>Signalements reçus</small><strong>{{ reportsOf(panelUid) }}</strong></div>
                <button type="button" class="adm-link" @click="openPersonFile(panelUid, panelName)">Voir sa fiche</button>
                <router-link class="adm-link" :to="{ path: '/profil/' + panelUid, query: { staff: '1' } }">Voir le profil</router-link>
              </template>
              <p v-else class="adm-muted">Compte inconnu.</p>

              <p v-if="selected.kind === 'staff' && selected.section === 'Signalements' && !selected.aboutPseudo" class="m-note">Aucune personne n’est indiquée dans ce message : pas de sanction possible depuis ici.</p>
              <div v-if="selected.aboutPseudo" class="fact">
                <small>Personne concernée, d’après le message</small>
                <strong>{{ selected.aboutPseudo }}</strong>
                <p v-if="targetLookup === 'loading'">Recherche…</p>
                <p v-else-if="targetLookup === 'missing'">Aucun membre avec ce pseudo : vérifie l’orthographe.</p>
                <router-link v-else-if="target" class="adm-link" :to="{ path: '/profil/' + target.uid, query: { staff: '1' } }">Voir le profil du signalé</router-link>
              </div>
              <p v-if="otherReports" class="warning">{{ target.pseudo }} : déjà {{ otherReports }} autre{{ otherReports > 1 ? "s" : "" }} signalement{{ otherReports > 1 ? "s" : "" }}</p>
              <details v-if="history.length" :key="'log-' + selected.key">
                <summary>Historique de {{ target.pseudo }} ({{ history.length }})</summary>
                <p v-for="entry in history" :key="entry.id"><span>{{ logDate(entry.createdAt) }}</span>{{ LOG_LABELS[entry.kind] || entry.kind }}<template v-if="entry.reason"> : {{ entry.reason }}</template></p>
              </details>
            </section>
          </template>
        </div>
      </template>
    </main>

    <div v-if="modal && target" class="adm-backdrop" @click.self="modal = null">
      <form class="adm-modal" @submit.prevent="confirmSanction">
        <header><h2>{{ SANCTION_LABELS[modal] }} {{ target.pseudo }}</h2><button type="button" aria-label="Fermer" @click="modal = null">×</button></header>
        <div v-if="modal === 'suspend'" class="m-choices"><button v-for="d in ['24 heures', '7 jours', '30 jours']" :key="d" type="button" :class="{ on: duration === d }" @click="duration = d">{{ d }}</button></div>
        <p v-if="modal === 'ban'" class="m-alert">Le bannissement est sans date de fin : la personne ne pourra plus publier, commenter ni écrire (tu pourras lever la sanction).</p>
        <p v-if="modal === 'suspend'" class="m-note">Pendant la suspension, la personne peut lire l’appli mais ne peut plus publier, commenter ni écrire. Elle voit un bandeau avec le motif.</p>
        <p v-if="modal === 'dismiss'" class="m-note">Rien n’est envoyé à la personne. La décision est seulement ajoutée à l’historique.</p>
        <div v-if="modal !== 'dismiss'" class="chips"><button v-for="motif in MOTIFS" :key="motif" type="button" @click="reason = motif">{{ motif }}</button></div>
        <label class="m-field">{{ modal === "warn" ? "Message envoyé à la personne" : modal === "dismiss" ? "Note pour l’historique" : "Motif (envoyé à la personne)" }}
          <textarea v-model="reason" rows="3" maxlength="500" placeholder="Ex. : propos insultants envers un autre membre"></textarea>
        </label>
        <div class="m-actions"><button type="button" class="btn" @click="modal = null">Annuler</button><button type="submit" :class="['btn', modal === 'ban' ? 'danger' : 'main']" :disabled="reason.trim().length < 5 || busyModal">{{ busyModal ? "Envoi…" : "Confirmer" }}</button></div>
      </form>
    </div>
    <div v-if="retractOpen && subject" class="adm-backdrop" @click.self="retractOpen = false">
      <form class="adm-modal" @submit.prevent="confirmRetract">
        <header><h2>Retirer une sanction de {{ subject.pseudo }}</h2><button type="button" aria-label="Fermer" @click="retractOpen = false">×</button></header>
        <p class="m-note">À utiliser quand la sanction était une erreur. Elle disparaît de la boîte de la personne (et de la cloche), son compte est débloqué si besoin, et le message d’excuses ci-dessous lui est envoyé. L’historique du staff garde la trace.</p>
        <div class="m-choices"><button v-for="entry in retractable" :key="entry.id" type="button" :class="{ on: retractId === entry.id }" @click="pickRetract(entry.id)">{{ LOG_LABELS[entry.kind] }} · {{ logDate(entry.createdAt) }}</button></div>
        <p v-if="retractEntry && retractEntry.reason" class="m-note">Motif de l’époque : {{ retractEntry.reason }}</p>
        <label class="m-field">Message d’excuses (envoyé à la personne)
          <textarea v-model="apology" rows="5" maxlength="1000"></textarea>
        </label>
        <div class="m-actions"><button type="button" class="btn" @click="retractOpen = false">Annuler</button><button type="submit" class="btn main" :disabled="apology.trim().length < 10 || !retractEntry || busyModal">{{ busyModal ? "Envoi…" : "Retirer et envoyer les excuses" }}</button></div>
      </form>
    </div>
    <div v-if="zoomShot" class="adm-backdrop adm-zoom" @click="zoomShot = ''">
      <img :src="zoomShot" alt="Capture d’écran en grand" />
      <a :href="zoomShot" target="_blank" rel="noopener noreferrer" @click.stop>Ouvrir dans un nouvel onglet</a>
    </div>
    <div v-if="toast" class="adm-toast" role="status">{{ toast }}</div>
  </div>
</template>

<style>
/* L'espace admin est toujours sombre, avec le bleu comme couleur principale. Les blocs « Le site » et « Membres » reprennent ces couleurs. */
.adm { --bg: #07080d; --card: #11131c; --raised: #1a1d29; --line: #2a2e40; --text: #f4f6ff; --soft: #c9cee4; --muted: #9097b5; --accent: #8b9bff; --on: #07080d; --tint: #232a55; --red: #ff8296; --redbg: #3a1620; --amber: #ffc561; --amberbg: #36270c; --green: #5fdca3; --greenbg: #0e3023; color-scheme: dark; }
/* Dans l’espace admin, on fait défiler sans voir de barre. */
.adm, .adm *, html:has(.adm) { scrollbar-width: none; }
.adm::-webkit-scrollbar, .adm *::-webkit-scrollbar, html:has(.adm)::-webkit-scrollbar { display: none; }
/* Sur téléphone, les champs et les cartes ne dépassent jamais de l’écran. */
@media (max-width: 860px) { .adm, .adm * { box-sizing: border-box; } }
</style>

<style scoped>
.adm { display: grid; grid-template-columns: 212px minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); height: 100svh; overflow: hidden; color: var(--text); background: var(--bg); font: 14px/1.5 'DM Sans', sans-serif; }
button, input, textarea { font-family: inherit; font-size: inherit; }
button { cursor: pointer; }
button:disabled { opacity: .5; cursor: not-allowed; }
button:focus-visible, input:focus-visible, textarea:focus-visible, a:focus-visible, summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
svg { width: 18px; height: 18px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
h1 { margin: 0; font: 600 26px/1.2 'Space Grotesk', sans-serif; }
h2, h3 { margin: 0; font: 600 17px/1.3 'Space Grotesk', sans-serif; overflow-wrap: anywhere; }
p { margin: 0; }
ul { margin: 0; padding: 0; list-style: none; }

.adm-side { display: flex; min-height: 0; flex-direction: column; gap: 24px; overflow-y: auto; padding: 20px 12px; color: #a9b0cc; background: #000; }
.adm-brand { display: flex; align-items: center; gap: 10px; margin: 0 8px; color: #fff; font: 600 18px 'Space Grotesk', sans-serif; }
.adm-brand span { display: grid; width: 30px; height: 30px; place-items: center; border-radius: 9px; color: transparent; background: url("/icon-192.png") center / cover no-repeat; font-size: 0; }
.adm-tag { padding: 2px 7px; border-radius: 10px; color: #0c0f1d; background: #c8f45a; font: 700 10px 'DM Sans', sans-serif; text-transform: uppercase; }
.adm-brand-mob { display: none; }
.adm-side nav { display: grid; gap: 4px; }
.adm-side button { display: flex; align-items: center; gap: 12px; min-height: 40px; padding: 0 10px; border: 0; border-radius: 10px; color: inherit; background: none; text-align: left; }
.adm-side button:hover { color: #fff; background: #ffffff14; }
.adm-side nav button.on { color: #0c0f1d; background: #fff; font-weight: 600; }
.adm-side b { margin-left: auto; padding: 0 7px; border-radius: 8px; color: #fff; background: #e5384f; font-size: 12px; }
.adm-side em { width: 8px; height: 8px; margin-left: auto; border-radius: 50%; background: #e5384f; }
.adm-side .adm-logout { margin-top: auto; }
.adm-side .adm-member + .adm-logout { margin-top: 0; }

.adm-main { display: flex; min-width: 0; min-height: 0; flex-direction: column; gap: 14px; padding: 20px 24px; }
.adm-head { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.adm-search { display: flex; width: 280px; height: 38px; margin-left: auto; align-items: center; gap: 8px; padding: 0 12px; border: 1px solid var(--line); border-radius: 10px; color: var(--muted); background: var(--card); }
.adm-search:focus-within { border-color: var(--accent); }
.adm-search input { min-width: 0; flex: 1; border: 0; outline: 0; color: var(--text); background: none; }
kbd { padding: 0 5px; border: 1px solid currentColor; border-radius: 5px; font: 11px/16px 'DM Sans', sans-serif; opacity: .6; }
.adm-filters { display: flex; gap: 2px; padding: 3px; border: 1px solid var(--line); border-radius: 11px; background: var(--card); }
.adm-filters button { height: 30px; padding: 0 12px; border: 0; border-radius: 8px; color: var(--muted); background: none; }
.adm-filters button.on { color: var(--on); background: var(--accent); font-weight: 600; }
.adm-error { padding: 10px 12px; border-radius: 10px; color: var(--red); background: var(--redbg); }

.adm-tiles { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; }
.tile { display: flex; min-width: 0; align-items: center; gap: 12px; padding: 12px 14px; border: 2px solid transparent; border-radius: 14px; color: var(--text); background: var(--card); text-align: left; }
.tile.on { border-color: var(--accent); background: var(--tint); }
.tile strong { color: var(--muted); font: 600 26px/1 'Space Grotesk', sans-serif; font-variant-numeric: tabular-nums; }
.tile strong.hot { color: var(--red); }
.tile-name { overflow: hidden; color: var(--soft); font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.ic { display: grid; width: 34px; height: 34px; flex: none; place-items: center; border-radius: 10px; }
.ic.red { color: var(--red); background: var(--redbg); }
.ic.amber { color: var(--amber); background: var(--amberbg); }
.ic.blue { color: var(--accent); background: var(--tint); }
.ic.green { color: var(--green); background: var(--greenbg); }
.ic.grey { color: var(--muted); background: var(--raised); }

.adm-box { min-width: 0; min-height: 0; overflow: auto; border: 1px solid var(--line); border-radius: 16px; background: var(--card); }
.adm-empty { display: grid; flex: 1; place-content: center; justify-items: center; gap: 6px; padding: 28px; color: var(--muted); text-align: center; }
.adm-empty strong { color: var(--text); font: 600 20px 'Space Grotesk', sans-serif; }
.adm-cols { display: grid; flex: 1; min-height: 0; grid-template-columns: 290px minmax(0, 1fr) 250px; grid-template-rows: minmax(0, 1fr); gap: 12px; }
.adm-queue button { display: grid; width: 100%; gap: 4px; padding: 12px 14px; border: 0; border-bottom: 1px solid var(--line); color: var(--text); background: none; text-align: left; }
.adm-queue button:hover { background: var(--raised); }
.adm-queue button.on { background: var(--tint); box-shadow: inset 3px 0 0 var(--accent); }
.q-top { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 8px; }
.q-top strong { overflow-wrap: anywhere; font-weight: 600; }
.q-top time { color: var(--muted); font-size: 12px; }
.q-text { display: -webkit-box; overflow: hidden; color: var(--muted); font-size: 13px; overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.badge { width: fit-content; padding: 2px 9px; border-radius: 8px; font-size: 12px; font-weight: 600; }
.badge.ok { color: var(--green); background: var(--greenbg); }
.badge.bad { color: var(--red); background: var(--redbg); }
.badge.wait { color: var(--amber); background: var(--amberbg); }

.adm-work { display: flex; flex-direction: column; overflow: hidden; }
.adm-work > header { display: flex; align-items: center; gap: 12px; padding: 14px 18px; border-bottom: 1px solid var(--line); }
.adm-work > header div { min-width: 0; flex: 1; }
.adm-work > header p { color: var(--muted); font-size: 13px; }
.thread { display: flex; min-height: 90px; flex: 1; flex-direction: column; align-items: flex-start; gap: 10px; overflow-y: auto; padding: 18px; }
.thread > * { flex: none; }
.bubble { max-width: 80%; padding: 12px 16px; border-radius: 16px 16px 16px 5px; background: var(--raised); font-size: 15px; white-space: pre-wrap; overflow-wrap: anywhere; }
.bubble.me { align-self: flex-end; border-radius: 16px 16px 5px 16px; color: var(--on); background: var(--accent); }
.bubble small { display: block; margin-bottom: 2px; font-size: 12px; opacity: .75; white-space: normal; }
.quote { display: grid; width: 100%; gap: 4px; padding: 12px 14px; border-radius: 12px; background: var(--amberbg); overflow-wrap: anywhere; }
.quote small { color: var(--soft); font-size: 12px; }
.shots { display: flex; flex-wrap: wrap; gap: 8px; }
.shots button { display: block; width: 96px; height: 96px; overflow: hidden; padding: 0; border: 1px solid var(--line); border-radius: 10px; background: var(--raised); cursor: zoom-in; }
.shots img { width: 100%; height: 100%; object-fit: cover; }
.people-forms { display: grid; width: 100%; gap: 12px; padding-top: 12px; border-top: 1px solid var(--line); }
.people-forms > div { display: grid; justify-items: end; gap: 8px; }
.people-forms .m-field { width: 100%; }

.foot { display: flex; flex: 0 1 auto; flex-direction: column; max-height: 68%; gap: 8px; overflow-y: auto; padding: 12px 18px 14px; border-top: 1px solid var(--line); }
.foot > * { flex: none; }
.foot:not(:has(button, p)) { display: none; }
textarea { width: 100%; padding: 10px 12px; border: 1px solid var(--line); border-radius: 12px; color: var(--text); background: var(--bg); resize: vertical; }
textarea::placeholder, input::placeholder { color: var(--muted); }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chips button { min-height: 28px; padding: 0 10px; border: 1px solid var(--line); border-radius: 8px; color: var(--soft); background: none; font-size: 13px; }
.chips button:hover { border-color: var(--accent); color: var(--text); }
.adm-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.bar:not(:has(*)) { display: none; }
.decide { display: contents; }
.decide small, .wide { width: 100%; color: var(--muted); font-size: 12px; }
.btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 38px; padding: 0 14px; border: 1px solid var(--line); border-radius: 10px; color: var(--text); background: none; font-weight: 500; }
.btn.main { border-color: var(--accent); color: var(--on); background: var(--accent); font-weight: 600; }
.btn.danger { border-color: var(--redbg); color: var(--red); background: var(--redbg); }
.warning { color: var(--red); font-size: 13px; font-weight: 600; }
.m-note { color: var(--muted); font-size: 12px; }
.m-field { display: grid; gap: 5px; color: var(--soft); font-size: 13px; }
.adm-link { width: fit-content; padding: 0; border: 0; color: var(--accent); background: none; font-weight: 600; text-decoration: none; }
.adm-link:hover { text-decoration: underline; }

.adm-person, .adm-file { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding: 18px; }
.adm-person > *, .adm-file > * { flex: none; }
.adm-avatar { display: grid; width: 52px; height: 52px; place-items: center; border-radius: 16px; color: var(--on); background: var(--accent); font: 600 22px 'Space Grotesk', sans-serif; }
.adm-muted { color: var(--muted); font-size: 13px; overflow-wrap: anywhere; }
.fact { display: grid; width: 100%; justify-items: start; gap: 6px; padding: 12px; border-radius: 12px; background: var(--raised); overflow-wrap: anywhere; }
.fact small { color: var(--muted); font-size: 12px; }
details { width: 100%; padding-top: 10px; border-top: 1px solid var(--line); }
summary { font-weight: 600; cursor: pointer; }
details p { margin-top: 8px; color: var(--soft); font-size: 13px; overflow-wrap: anywhere; }
details p span { display: block; color: var(--muted); font-size: 12px; }
details .adm-link { margin-top: 10px; font-size: 13px; }

.adm-members { display: grid; flex: 1; min-height: 0; grid-template-columns: minmax(0, 1fr) 330px; grid-template-rows: minmax(0, 1fr); gap: 12px; }
.adm-site { display: grid; min-height: 0; grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: start; gap: 12px; overflow-y: auto; }
.adm-site > section { display: grid; min-width: 0; gap: 10px; }
.adm-case-back { display: none; }

.adm-backdrop { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; overflow-y: auto; padding: 16px; background: rgba(0,0,0,.7); }
.adm-modal { display: grid; width: min(100%, 460px); gap: 14px; padding: 18px; border: 1px solid var(--line); border-radius: 16px; background: var(--card); }
.adm-modal header { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.adm-modal header button { border: 0; color: var(--muted); background: none; font-size: 22px; }
.m-alert { padding: 10px 12px; border-radius: 10px; color: var(--red); background: var(--redbg); font-size: 13px; }
.m-choices { display: flex; flex-wrap: wrap; gap: 8px; }
.m-choices button { flex: 1; padding: 10px; border: 1px solid var(--line); border-radius: 10px; color: var(--soft); background: none; font-weight: 600; }
.m-choices button.on { border-color: var(--accent); color: var(--text); background: var(--tint); }
.m-actions { display: flex; justify-content: flex-end; gap: 8px; }
.adm-zoom { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; cursor: zoom-out; }
.adm-zoom img { max-width: min(96vw, 900px); max-height: 82svh; border-radius: 12px; object-fit: contain; }
.adm-zoom a { color: var(--text); }
.adm-toast { position: fixed; z-index: 300; bottom: 20px; left: 50%; width: max-content; max-width: min(460px, calc(100vw - 32px)); transform: translateX(-50%); padding: 11px 16px; border-radius: 12px; color: #07080d; background: #f4f6ff; font-weight: 600; box-shadow: 0 10px 30px rgba(0,0,0,.4); }

@media (max-width: 1300px) {
  .adm-site { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 1150px) {
  .tile-name { display: none; }
  .tile { justify-content: center; }
  .adm-cols { grid-template-columns: 250px minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) minmax(0, 130px); }
  .adm-queue { grid-row: 1 / 3; }
}
/* ---- Téléphone : menu en bas, catégories en pastilles, message ouvert comme une messagerie ---- */
.adm-title { display: contents; }
.compose { display: contents; }
.adm-sub, .adm-out, .adm-av, .adm-fiche, .adm-decide, .adm-shade, .adm-site-tabs, .ico-send { display: none; }

@media (max-width: 860px) {
  /* La liste fait défiler la page ; le menu reste en bas. */
  .adm { display: block; height: auto; min-height: 100svh; overflow: visible; }
  .adm-side { position: fixed; z-index: 30; right: 0; bottom: 0; left: 0; display: block; overflow: visible; padding: 6px 8px calc(8px + env(safe-area-inset-bottom)); border-top: 1px solid var(--line); }
  .adm-side .adm-brand, .adm-side .adm-logout, .adm-side .adm-member { display: none; }
  .adm-brand-mob { display: flex; margin: 0 0 12px; }
  .adm-side nav { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .adm-side nav button { position: relative; flex-direction: column; justify-content: center; gap: 3px; padding: 4px; font-size: 11px; }
  .adm-side nav button.on { color: var(--text); background: none; }
  .adm-side nav button.on svg { color: var(--accent); }
  .adm-side nav svg { width: 22px; height: 22px; }
  .adm-side b { position: absolute; top: 0; left: calc(50% + 6px); margin: 0; }
  .adm-side em { position: absolute; top: 2px; left: calc(50% + 9px); width: 11px; height: 11px; margin: 0; border: 2px solid #000; }

  .adm-main { gap: 10px; padding: 14px 14px 96px; }
  .adm-head { display: contents; }
  .adm-title { display: flex; align-items: flex-start; gap: 10px; }
  .adm-title > div { min-width: 0; flex: 1; }
  .adm-title h1 { font-size: 22px; }
  .adm-sub { display: block; color: var(--muted); font-size: 12px; }
  .adm-out { display: grid; width: 38px; height: 38px; flex: none; place-items: center; border: 0; border-radius: 12px; color: var(--text); background: var(--card); }
  .adm-error { order: 1; }

  .adm-filters { order: 1; width: 100%; border: 0; border-radius: 13px; }
  .adm-filters button { height: 36px; flex: 1; border-radius: 10px; }
  .adm-tiles { order: 2; display: flex; flex-wrap: wrap; gap: 6px; }
  .tile { flex-direction: row; gap: 6px; min-height: 36px; padding: 6px 12px; border: 1px solid var(--line); border-radius: 20px; color: var(--soft); background: none; }
  .tile.on { color: var(--text); }
  .tile .ic, .tile strong:not(.hot) { display: none; }
  .tile-name { display: block; font-size: 13px; }
  .tile strong { order: 2; padding: 1px 6px; border-radius: 8px; background: var(--redbg); font: 700 11px/16px 'DM Sans', sans-serif; }
  .adm-search { order: 3; width: 100%; height: 42px; margin: 0; border-color: transparent; border-radius: 13px; }
  .adm-search kbd, .btn kbd { display: none; }
  .adm-empty, .adm-cols, .adm-members, .adm-site, .adm-site-tabs { order: 4; }
  .adm-empty { min-height: 220px; border: 0; background: none; }

  .adm-cols, .adm-members { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: none; overflow: visible; }
  .adm-box { overflow: visible; }
  .adm-queue { display: grid; grid-row: auto; gap: 8px; border: 0; background: none; }
  .adm-queue button { grid-template-columns: auto minmax(0, 1fr); column-gap: 12px; padding: 12px; border: 0; border-radius: 16px; background: var(--card); }
  .adm-queue button.on { background: var(--card); box-shadow: none; }
  .adm-queue button > :not(.adm-av) { grid-column: 2; }
  .adm-av { display: grid; grid-column: 1; grid-row: 1 / span 3; width: 40px; height: 40px; align-self: start; place-items: center; border-radius: 13px; color: var(--on); background: var(--accent); font-weight: 700; }
  .q-text { -webkit-line-clamp: 1; }

  .adm:not(.adm--case) .adm-work, .adm:not(.adm--case) .adm-person, .adm:not(.adm--case) .adm-file { display: none; }
  .adm--case .adm-side, .adm--case .adm-title, .adm--case .adm-head, .adm--case .adm-search, .adm--case .adm-filters, .adm--case .adm-tiles, .adm--case .adm-queue, .adm--case .adm-members > :deep(.mbr) { display: none; }
  .adm--case .adm-main { padding-bottom: 14px; }
  .adm--case .adm-case-back { display: inline-flex; flex: none; padding: 8px 11px; border: 0; border-radius: 12px; color: var(--text); background: var(--card); font-weight: 600; }

  /* Un message ouvert : il occupe tout l'écran, la réponse reste en bas. */
  .adm--case.adm--inbox { display: flex; height: 100svh; height: 100dvh; min-height: 0; flex-direction: column; overflow: hidden; }
  .adm--inbox.adm--case .adm-main { flex: 1; min-height: 0; gap: 0; padding: 0; }
  .adm--inbox.adm--case .adm-cols { display: flex; flex: 1; min-height: 0; flex-direction: column; gap: 0; }
  .adm--inbox.adm--case .adm-work { display: flex; flex: 1; min-height: 0; overflow: hidden; border: 0; border-radius: 0; background: none; }
  .adm-work > header { gap: 10px; padding: 14px 14px 10px; border: 0; }
  .adm-work > header .adm-case-back { font-size: 0; }
  .adm-work > header .adm-case-back::before { content: "←"; font-size: 17px; }
  .adm-fiche { display: flex; flex: none; align-items: center; gap: 10px; margin: 0 14px 4px; padding: 10px 12px; border: 0; border-radius: 16px; color: var(--text); background: var(--card); text-align: left; }
  .adm-fiche .adm-av { grid-row: auto; flex: none; align-self: center; }
  .adm-fiche > span:nth-child(2) { display: grid; min-width: 0; flex: 1; }
  .adm-fiche small { color: var(--muted); font-size: 12px; }
  .adm-fiche small.hot { color: var(--red); }
  .thread { min-height: 0; padding: 10px 14px; }
  .bubble { max-width: 90%; }
  .people-forms textarea { min-height: 150px; }
  .foot { max-height: 55%; padding: 10px 12px calc(12px + env(safe-area-inset-bottom)); }
  .compose { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: 8px; }
  .compose textarea { resize: none; }
  .compose .btn { width: 46px; height: 46px; padding: 0; border-radius: 14px; }
  .compose .txt-send { display: none; }
  .compose .ico-send { display: block; }
  .bar .btn { flex: 1 1 40%; }
  .decide { display: none; }
  .adm-decide { display: inline-flex; }

  /* Feuilles qui montent du bas : la fiche de la personne et la décision. */
  .adm-shade { position: fixed; z-index: 40; inset: 0; display: block; background: rgba(0,0,0,.65); }
  .adm--inbox .adm-person { display: none; }
  .adm--inbox .adm-person.open, .decide.open { position: fixed; z-index: 41; right: 0; bottom: 0; left: 0; display: flex; max-height: 80dvh; flex-direction: column; gap: 8px; overflow-y: auto; padding: 18px 16px calc(20px + env(safe-area-inset-bottom)); border: 0; border-radius: 22px 22px 0 0; background: var(--card); }
  .decide.open > * { flex: none; }
  .decide.open .btn { min-height: 46px; }

  .adm-site-tabs { display: flex; gap: 2px; padding: 3px; border-radius: 13px; background: var(--card); }
  .adm-site-tabs button { position: relative; flex: 1; height: 36px; border: 0; border-radius: 10px; color: var(--muted); background: none; }
  .adm-site-tabs button.on { color: var(--on); background: var(--accent); font-weight: 700; }
  .adm-site-tabs em { position: absolute; top: 5px; right: 6px; width: 7px; height: 7px; border-radius: 50%; background: #e5384f; }
  .adm-site { display: grid; grid-template-columns: minmax(0, 1fr); overflow: visible; }
  .adm-site > section:not(.on), .adm-site h2 { display: none; }
  .adm-toast { bottom: 88px; }
}
</style>
