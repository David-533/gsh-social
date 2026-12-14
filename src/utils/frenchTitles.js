// Noms français (ou anglais) bien connus qu'AniList ne retrouve pas toujours : on les relie au titre
// japonais romanisé (rōmaji) sous lequel la série est enregistrée là-bas.
// Chaque ligne : [noms que les gens tapent, titre chez AniList].
const ENTRIES = [
  [["l'attaque des titans", "attaque des titans", "attack on titan", "snk"], "Shingeki no Kyojin"],
  [["détective conan", "detective conan", "conan"], "Meitantei Conan"],
  [["le garçon et le héron", "the boy and the heron"], "Kimitachi wa Dou Ikiru ka"],
  [["demon slayer", "les rôdeurs de la nuit"], "Kimetsu no Yaiba"],
  [["my hero academia", "ma hero academia"], "Boku no Hero Academia"],
  [["les chevaliers du zodiaque"], "Saint Seiya"],
  [["nicky larson"], "City Hunter"],
  [["goldorak"], "UFO Robo Grendizer"],
  [["albator"], "Uchuu Kaizoku Captain Harlock"],
  [["olive et tom"], "Captain Tsubasa"],
  [["ken le survivant"], "Hokuto no Ken"],
  [["les mystérieuses cités d'or", "cités d'or"], "Taiyou no Ko Esteban"],
  [["princesse mononoké", "princesse mononoke"], "Mononoke Hime"],
  [["mon voisin totoro"], "Tonari no Totoro"],
  [["le château ambulant"], "Howl no Ugoku Shiro"],
  [["le voyage de chihiro", "spirited away"], "Sen to Chihiro no Kamikakushi"],
  [["kiki la petite sorcière"], "Majo no Takkyuubin"],
  [["le tombeau des lucioles"], "Hotaru no Haka"],
  [["ponyo sur la falaise"], "Gake no Ue no Ponyo"],
  [["le château dans le ciel"], "Tenkuu no Shiro Laputa"],
  [["your name"], "Kimi no Na wa."],
  [["les carnets de l'apothicaire"], "Kusuriya no Hitorigoto"],
  [["sailor moon"], "Bishoujo Senshi Sailor Moon"],
  [["cat's eyes"], "Cat's Eye"],
  [["kaiju n°8", "kaiju n 8", "kaiju no 8"], "Kaijuu 8-gou"],
  [["jojo", "l'étrange aventure de jojo", "jojo's bizarre adventure"], "JoJo no Kimyou na Bouken"],
  [["les sept péchés capitaux", "seven deadly sins"], "Nanatsu no Taizai"],
  [["fullmetal alchemist"], "Hagane no Renkinjutsushi"],
];

// Minuscules, sans accents, sans ponctuation : « L’Attaque des Titans ! » devient « l attaque des titans ».
export const normalize = text => String(text || "")
  .toLowerCase()
  .normalize("NFD")
  .replace(/[̀-ͯ]/g, "")
  .replace(/[^a-z0-9]+/g, " ")
  .trim();

const PREPARED = ENTRIES.map(([names, target]) => ({ names: names.map(normalize), target }));

// Renvoie les termes à chercher : les titres japonais trouvés d'abord, puis ce que la personne a tapé. 3 au maximum.
export const expandSearch = text => {
  const typed = String(text || "").trim();
  const n = normalize(typed);
  if (n.length < 2) return typed ? [typed] : [];
  const targets = [];
  for (const entry of PREPARED) {
    const hit = entry.names.some(name => n === name || (n.length >= 4 && name.startsWith(n)) || (name.length >= 6 && n.includes(name)));
    if (hit && !targets.includes(entry.target)) targets.push(entry.target);
    if (targets.length >= 2) break;
  }
  return [...targets, typed];
};
