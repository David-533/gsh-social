// Adresse à ouvrir pour recharger l'appli sur la même page sans reprendre une version gardée en mémoire.
// On passe par l'accueil (« /?/page »), que index.html retraduit en « /page », avec un paramètre « maj » unique.
// Sur GitHub Pages, une page comme /profil n'existe pas en tant que fichier : l'accueil, lui, existe toujours.
export function reloadUrl({ pathname, search = "", hash = "" }, base, version) {
  const route = pathname.startsWith(base) ? pathname.slice(base.length) : "";
  const params = search.slice(1).split("&").filter(part => part && !part.startsWith("maj="));
  params.push(`maj=${encodeURIComponent(String(version).slice(0, 12))}`);
  // Tous les paramètres doivent rester dans un seul bloc : index.html découpe l’adresse sur « & ».
  const encoded = params.map(part => part.replace(/&/g, "~and~")).join("~and~");
  return `${base}?/${route.replace(/&/g, "~and~")}&${encoded}${hash}`;
}
