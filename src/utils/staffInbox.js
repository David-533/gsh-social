// Boîte « Mes échanges avec le staff » : regroupe les demandes du membre, les réponses du staff
// et les messages du staff (dont les sanctions) dans une seule liste triable.

export const REQUEST_LABELS = { bug: "Bug", question: "Question", report: "Souci avec quelqu’un", other: "Autre", appeal: "Mon explication" };
export const SANCTION_TITLES = { warn: "Avertissement", suspend: "Suspension", ban: "Bannissement", lift: "Sanction levée" };
export const MESSAGE_KINDS = Object.keys(SANCTION_TITLES);

const millis = value => (value?.toMillis ? value.toMillis() : value instanceof Date ? value.getTime() : 0);
const oneLine = (text, max = 1000) => {
  const flat = String(text || "").replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};

// `requests` : documents `support` du membre ; `messages` : `users/{uid}/staffMessages`.
export const buildEntries = (requests = [], messages = []) => {
  // Une seule explication à la fois : tant qu’elle n’est pas close, on continue dans la même conversation.
  const openAppeal = requests.some(item => item.category === "appeal" && item.status !== "done");
  const fromRequests = requests.map(item => {
    const answered = Boolean(item.reply);
    const replied = Boolean(item.memberReply); // le membre a répondu à la réponse du staff
    const closed = Boolean(item.followUp); // le staff a eu le dernier mot
    const ended = item.category === "appeal" && item.status === "done"; // discussion close par le staff
    const more = Array.isArray(item.more) ? item.more.filter(entry => entry && (entry.from === "staff" || entry.from === "me") && typeof entry.text === "string") : [];
    const lastMore = more.at(-1);
    const moreAt = entry => (entry?.at ? new Date(Number(entry.at)) : null);
    // C'est au membre de parler : après la réponse du staff, ou après une demande d'informations (une réponse par message du staff).
    const myTurn = answered && !closed && !ended && (more.length ? lastMore.from === "staff" : !replied);
    const lastAt = closed ? item.followUpAt : lastMore ? moreAt(lastMore) : replied ? item.memberReplyAt : answered ? item.replyAt || item.createdAt : item.createdAt;
    const lastText = closed ? item.followUp : lastMore ? lastMore.text : replied ? item.memberReply : answered ? item.reply : "";
    const lastFromMe = !closed && (lastMore ? lastMore.from === "me" : replied);
    return {
      key: `request:${item.id}`,
      source: "request",
      id: item.id,
      type: "request",
      title: REQUEST_LABELS[item.category] || "Autre",
      snippet: ended && !answered ? "Discussion close" : !answered ? "En attente de réponse" : lastFromMe ? `Ta réponse : ${oneLine(lastText)}` : `Réponse du staff : ${oneLine(lastText)}`,
      unread: answered && item.replySeen === false,
      waiting: !answered && !ended,
      waitNote: ended ? "Le staff a clos cette discussion." : !answered ? "Le staff n’a pas encore répondu. Tu verras une pastille rouge ici dès qu’il y aura une réponse." : lastFromMe ? "Ta réponse est envoyée. Le staff te répondra dans cette conversation." : "",
      // On répond une fois à chaque message du staff, dans la même conversation (une demande « souci avec quelqu'un » devient « Autre »).
      canReply: myTurn,
      linked: true,
      // Messages supplémentaires déjà échangés : sert à ajouter la réponse à la suite (null = première réponse).
      moreThread: more.length ? more : null,
      quote: answered ? (lastMore?.from === "staff" ? lastMore.text : item.reply) : "",
      replyCategory: item.category === "report" ? "other" : item.category,
      at: lastAt,
      sort: millis(lastAt),
      thread: [
        { from: "me", at: item.createdAt, text: item.message },
        ...(answered ? [{ from: "staff", at: item.replyAt, text: item.reply }] : []),
        ...(replied ? [{ from: "me", at: item.memberReplyAt, text: item.memberReply }] : []),
        ...more.map(entry => ({ from: entry.from === "staff" ? "staff" : "me", at: moreAt(entry), text: entry.text })),
        ...(closed ? [{ from: "staff", at: item.followUpAt, text: item.followUp }] : []),
      ],
    };
  });
  const fromMessages = messages.map(item => {
    const sanction = MESSAGE_KINDS.includes(item.kind);
    const punished = item.kind === "suspend" || item.kind === "ban";
    return {
      key: `message:${item.id}`,
      source: "message",
      id: item.id,
      type: sanction ? "sanction" : "staff",
      title: sanction ? SANCTION_TITLES[item.kind] : "Message du staff",
      snippet: oneLine(item.text),
      unread: item.read === false,
      waiting: false,
      waitNote: punished && openAppeal ? "Tu as déjà une explication en cours : continue dans cette conversation-là." : "",
      canReply: !(punished && openAppeal),
      linked: false,
      quote: item.text || "",
      replyCategory: punished ? "appeal" : "other",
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
