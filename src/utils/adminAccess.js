// Le compte admin n'a pas de côté membre. Il ne garde que ce qu'il faut pour juger un signalement :
// le profil d'un autre membre et une publication précise du fil.
export function adminCanOpen(to, uid) {
  if (to.name === "Admin") return true;
  if (to.name === "MemberProfile") return to.params.memberId !== uid;
  if (to.name === "Communaute") return Boolean(to.query.post);
  const memberPage = to.meta.social || to.meta.setup || ["login", "loginPage", "Inscription"].includes(to.name);
  return !memberPage;
}
