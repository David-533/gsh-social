// Mise en forme des messages du staff et des signalements pour l'espace admin.

export const SECTIONS = ["Bug", "Question", "Signalements", "Autre", "Sanctionnés"];
export const STATUS_LABELS = { new: "Nouveau", progress: "En cours", done: "Traité" };

const CATEGORY_SECTIONS = { bug: "Bug", question: "Question", report: "Signalements", other: "Autre", appeal: "Sanctionnés" };
const CATEGORY_LABELS = { bug: "Bug", question: "Question", report: "Signalement", other: "Autre", appeal: "Sanctionné" };
const REASON_LABELS = {
  spam: "spam",
  harcelement: "harcèlement",
  inapproprie: "contenu inapproprié",
  usurpation: "usurpation d’identité",
  autre: "autre",
};

// Un document sans statut est « nouveau » (les messages sont créés sans statut, l'admin l'ajoute).
const statusOf = data => (STATUS_LABELS[data.status] ? data.status : "new");
const toDate = value => (value?.toDate ? value.toDate() : value instanceof Date ? value : null);

export const formatAdminDate = (value, now = new Date()) => {
  const date = toDate(value);
  if (!date) return "À l’instant";
  const time = date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  const startOfDay = day => new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  const diffDays = Math.round((startOfDay(now) - startOfDay(date)) / 86400000);
  if (diffDays === 0) return `Aujourd’hui, ${time}`;
  if (diffDays === 1) return `Hier, ${time}`;
  return `${date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}, ${time}`;
};

// Échanges supplémentaires d'un cas : demandes d'informations du staff ("staff") et réponses du membre ("me").
const moreOf = (data, now) => (Array.isArray(data.more) ? data.more : [])
  .filter(entry => entry && (entry.from === "staff" || entry.from === "me") && typeof entry.text === "string")
  .map(entry => ({ from: entry.from, text: entry.text, at: entry.at, date: formatAdminDate(new Date(Number(entry.at) || Date.now()), now) }));

export const supportItem = (data, now) => ({
  key: `staff:${data.id}`,
  kind: "staff",
  id: data.id,
  section: CATEGORY_SECTIONS[data.category] || "Autre",
  category: CATEGORY_LABELS[data.category] || "Autre",
  pseudo: data.pseudo || "Membre",
  email: data.email || "",
  userId: data.uid || "",
  date: formatAdminDate(data.createdAt, now),
  sortTime: toDate(data.createdAt)?.getTime() || Date.now(),
  status: statusOf(data),
  text: data.message || "",
  aboutPseudo: data.aboutPseudo || "",
  screenshots: Array.isArray(data.screenshots) ? data.screenshots.filter(url => typeof url === "string").slice(0, 3) : [],
  reply: data.reply || "",
  replyDate: data.reply ? formatAdminDate(data.replyAt, now) : "",
  followUp: data.followUp || "",
  followUpDate: data.followUp ? formatAdminDate(data.followUpAt, now) : "",
  memberReply: data.memberReply || "",
  memberReplyDate: data.memberReply ? formatAdminDate(data.memberReplyAt, now) : "",
  // Le membre a répondu et le staff n'a pas encore eu le dernier mot : à regarder.
  more: moreOf(data, now),
  needsReply: Boolean(data.memberReply) && !data.followUp && statusOf(data) !== "done" && (moreOf(data, now).at(-1)?.from ?? "me") === "me",
  waitingMember: Boolean(data.memberReply) && !data.followUp && moreOf(data, now).at(-1)?.from === "staff",
});

// `names` : pseudos déjà connus ({ [uid]: pseudo }) du signalé et de la personne qui signale.
export const reportItem = (data, names = {}, now) => {
  const target = names[data.targetOwnerId] || "un membre";
  const reporter = names[data.reporterId] || "un membre";
  const reason = REASON_LABELS[data.reason] || "autre";
  const details = (data.details || "").trim();
  return {
    key: `report:${data.id}`,
    kind: "report",
    id: data.id,
    section: "Signalements",
    category: data.targetType === "post" ? "Publication" : data.targetType === "circle" ? "Message de cercle" : "Profil",
    pseudo: `Signalé : ${target}`,
    email: `Signalé par ${reporter}`,
    userId: data.targetOwnerId || "",
    reporterId: data.reporterId || "",
    reporterName: names[data.reporterId] || "",
    targetName: names[data.targetOwnerId] || "",
    targetType: data.targetType || "",
    targetId: data.targetId || "",
    reporterNotified: Boolean(data.reporterNotified),
    targetNotified: Boolean(data.targetNotified),
    screenshots: [],
    aboutPseudo: "",
    reply: "",
    replyDate: "",
    date: formatAdminDate(data.createdAt, now),
    sortTime: toDate(data.createdAt)?.getTime() || Date.now(),
    status: statusOf(data),
    text: `Motif : ${reason}.${details ? ` Précisions : « ${details} »` : ""}`,
  };
};

export const countNew = (items, section) => items.filter(item => item.section === section && (item.status === "new" || item.needsReply)).length;

// Personnes signalées (avec le bouton Signaler), les plus signalées en premier. `items` : les cas déjà transformés (statuts affichés), `names` : { uid: pseudo }.
export const buildPeople = (items, names = {}) => {
  const byPerson = new Map();
  items.filter(item => item.kind === "report" && item.userId).forEach(item => {
    if (!byPerson.has(item.userId)) byPerson.set(item.userId, []);
    byPerson.get(item.userId).push(item);
  });
  return [...byPerson].map(([uid, list]) => {
    const reports = [...list].sort((a, b) => b.sortTime - a.sortTime);
    const count = reports.length;
    const of = status => reports.filter(report => report.status === status).length;
    const parts = [[of("done"), "traité"], [of("progress"), "en cours"], [of("new"), "nouveau"]].filter(([n]) => n);
    return {
      uid,
      name: names[uid] || reports.find(report => report.targetName)?.targetName || "Membre",
      count,
      reports,
      last: reports[0].date,
      lastTime: reports[0].sortTime,
      level: count >= 3 ? "new" : "progress", // rouge à partir de 3 signalements, jaune avant
      summary: parts.map(([n, label]) => `${n} ${label}${n > 1 && label !== "en cours" ? "s" : ""}`).join(" · "),
    };
  }).sort((a, b) => b.count - a.count || b.lastTime - a.lastTime);
};

// Filtre de la file « À traiter ». Une réponse du membre revient dans « Nouveau » : elle attend le staff,
// et le chiffre de la case correspond ainsi à ce qu'on voit dans la liste.
export const matchesFilter = (item, filter) => {
  if (filter === "new") return item.status === "new" || Boolean(item.needsReply);
  if (filter === "progress") return item.status === "progress" && !item.needsReply;
  return item.status === filter;
};

// À l'ouverture : la première catégorie qui a quelque chose à traiter (dans l'ordre des cases).
export const firstSectionToHandle = (items, order) => order.find(section => countNew(items, section)) || order[0];
