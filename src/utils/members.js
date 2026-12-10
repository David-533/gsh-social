// Liste « Membres » de l'espace admin : les comptes du staff n'y figurent pas.
export function memberRows(users, staffIds, sanctions, search = "", now = Date.now()) {
  const term = search.trim().toLocaleLowerCase("fr-FR");
  return users
    .filter(user => !staffIds.has(user.id))
    .map(user => ({
      id: user.id,
      pseudo: user.pseudo || "Sans pseudo",
      photo: user.photo || "",
      joined: user.createdAt?.toMillis?.() ?? 0,
      sanction: sanctionTag(sanctions.get(user.id), now),
    }))
    .filter(row => row.pseudo.toLocaleLowerCase("fr-FR").includes(term))
    .sort((left, right) => right.joined - left.joined);
}

export function sanctionTag(sanction, now = Date.now()) {
  if (!sanction) return "";
  if (sanction.kind === "banned") return "Banni";
  return (sanction.until?.toMillis?.() ?? 0) > now ? "Suspendu" : "";
}

export const joinedText = time => time
  ? `Compte créé le ${new Date(time).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}`
  : "Date de création inconnue";
