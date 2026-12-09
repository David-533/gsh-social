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
    const replied = Boolean(item.memberReply); // le membre a répondu à la réponse du staff
    const closed = Boolean(item.followUp); // le staff a eu le dernier mot
    const lastAt = closed ? item.followUpAt : replied ? item.memberReplyAt : answered ? item.replyAt || item.createdAt : item.createdAt;
    return {
      key: `request:${item.id}`,
      source: "request",
      id: item.id,
      type: "request",
      title: REQUEST_LABELS[item.category] || "Autre",
      snippet: closed ? `Réponse du staff : ${oneLine(item.followUp, 70)}` : replied ? `Ta réponse : ${oneLine(item.memberReply, 70)}` : answered ? `Réponse du staff : ${oneLine(item.reply, 70)}` : "En attente de réponse",
      unread: answered && item.replySeen === false,
      waiting: !answered,
      waitNote: !answered ? "Le staff n’a pas encore répondu. Tu verras une pastille rouge ici dès qu’il y aura une réponse." : replied && !closed ? "Ta réponse est envoyée. Le staff te répondra dans cette conversation." : "",
      // On peut répondre une seule fois à la réponse du staff, dans la même conversation (une demande « souci avec quelqu'un » devient « Autre »).
      canReply: answered && !replied && !closed,
      linked: true,
      quote: answered ? item.reply : "",
      replyCategory: item.category === "report" ? "other" : item.category,
      at: lastAt,
      sort: millis(lastAt),
      thread: [
        { from: "me", at: item.createdAt, text: item.message },
        ...(answered ? [{ from: "staff", at: item.replyAt, text: item.reply }] : []),
        ...(replied ? [{ from: "me", at: item.memberReplyAt, text: item.memberReply }] : []),
        ...(closed ? [{ from: "staff", at: item.followUpAt, text: item.followUp }] : []),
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
      waitNote: "",
      canReply: true,
      linked: false,
      quote: item.text || "",
      replyCategory: "other",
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
