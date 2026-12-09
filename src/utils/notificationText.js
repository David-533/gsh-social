// Textes, liens et dates relatives des notifications (cloche).

export const notificationText = notification => {
  switch (notification.type) {
    case "like": return "a aimé ta publication";
    case "comment": return notification.preview ? `a commenté : « ${notification.preview} »` : "a commenté ta publication";
    case "follow": return "s’est abonné à toi";
    case "staffmsg": return "t’a envoyé un message";
    case "staff": return "a répondu à ta demande";
    case "group": return notification.groupName ? `t’a invité dans le groupe « ${notification.groupName} »` : "t’a invité dans un groupe";
    default: return "a une nouvelle activité";
  }
};

export const notificationRoute = notification => {
  // `?open=` indique quel échange ouvrir (la page choisit alors le bon onglet).
  if (notification.type === "staffmsg") return notification.requestId ? `/staff?open=${encodeURIComponent(`message:${notification.requestId}`)}` : "/staff";
  if (notification.type === "staff") return notification.requestId ? `/staff?open=${encodeURIComponent(`request:${notification.requestId}`)}` : "/staff";
  if (notification.type === "follow") return `/profil/${notification.actorId}`;
  if (notification.type === "group") return notification.groupId ? `/messages?group=${encodeURIComponent(notification.groupId)}` : "/messages";
  const page = notification.surface === "feed" ? "/communaute" : "/profil";
  // `?post=` indique à la page quelle publication mettre en avant.
  return notification.postId ? `${page}?post=${encodeURIComponent(notification.postId)}` : page;
};

export const relativeTime = (value, now = Date.now()) => {
  const time = value?.toMillis ? value.toMillis() : value instanceof Date ? value.getTime() : Number(value);
  if (!Number.isFinite(time)) return "à l’instant";
  const seconds = Math.max(0, Math.round((now - time) / 1000));
  if (seconds < 60) return "à l’instant";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "hier";
  if (days < 7) return `il y a ${days} j`;
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(time);
};
