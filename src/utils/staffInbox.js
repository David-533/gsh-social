// Boîte « Mes échanges avec le staff » : regroupe les demandes du membre, les réponses du staff
// et les messages du staff (dont les sanctions) dans une seule liste triable.

export const REQUEST_LABELS = { bug: "Bug", question: "Question", report: "Souci avec quelqu’un", other: "Autre" };
export const SANCTION_TITLES = { warn: "Avertissement", suspend: "Suspension", ban: "Bannissement", lift: "Sanction levée" };
export const MESSAGE_KINDS = Object.keys(SANCTION_TITLES);

const millis = value => (value?.toMillis ? value.toMillis() : value instanceof Date ? value.getTime() : 0);
const oneLine = (text, max = 90) => {
  const flat = String(text || "").replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};

// `requests` : documents `support` du membre ; `messages` : `users/{uid}/staffMessages`.
export const buildEntries = (requests = [], messages = []) => {
  const fromRequests = requests.map(item => {
    const answered = Boolean(item.reply);
    return {
      key: `request:${item.id}`,
      source: "request",
      id: item.id,
      type: "request",
      title: REQUEST_LABELS[item.category] || "Autre",
      snippet: answered ? `Réponse du staff : ${oneLine(item.reply, 70)}` : "En attente de réponse",
      unread: answered && item.replySeen === false,
      waiting: !answered,
      at: answered ? item.replyAt || item.createdAt : item.createdAt,
      sort: millis(answered ? item.replyAt || item.createdAt : item.createdAt),
      thread: [
        { from: "me", at: item.createdAt, text: item.message },
        ...(answered ? [{ from: "staff", at: item.replyAt, text: item.reply }] : []),
      ],
    };
  });
  const fromMessages = messages.map(item => {
    const sanction = MESSAGE_KINDS.includes(item.kind);
    return {
      key: `message:${item.id}`,
      source: "message",
      id: item.id,
      type: sanction ? "sanction" : "staff",
      title: sanction ? SANCTION_TITLES[item.kind] : "Message du staff",
      snippet: oneLine(item.text),
      unread: item.read === false,
      waiting: false,
      at: item.createdAt,
      sort: millis(item.createdAt),
      thread: [{ from: "staff", at: item.createdAt, text: item.text }],
    };
  });
  return [...fromRequests, ...fromMessages].sort((a, b) => b.sort - a.sort);
};

export const filterEntries = (entries, tab) => (tab === "all" ? entries : entries.filter(entry => entry.type === tab));
export const countUnread = (entries, tab) => filterEntries(entries, tab).filter(entry => entry.unread).length;

// Texte de l'état du compte, ou `null` si aucune sanction n'est en cours.
export const sanctionState = (sanction, now = Date.now()) => {
  if (!sanction) return null;
  if (sanction.kind === "banned") return "Ton compte est banni : tu peux lire l’application, mais plus publier, commenter ni écrire.";
  const until = millis(sanction.until);
  if (until <= now) return null;
  return `Ton compte est suspendu jusqu’au ${new Date(until).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}.`;
};
