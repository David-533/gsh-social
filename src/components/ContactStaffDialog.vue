<script setup>
import { sanctionState } from "../utils/staffInbox";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { auth } from "../firebase";
import { searchUsers } from "../services/socialService";
import { SUPPORT_SCREENSHOTS_MAX, subscribeMyRequests, subscribeMySanction, uploadScreenshot } from "../services/supportService";
import { DEFAULT_PROFILE_PHOTO } from "../stores/userStore";

// `send` : fonction asynchrone fournie par la page ({ category, message }) ; elle lève une erreur en cas d'échec.
const props = defineProps({ send: { type: Function, required: true } });
const emit = defineEmits(["close"]);
const router = useRouter();
const openInbox = () => { emit("close"); router.push("/staff"); };

const ICONS = {
  close: "M6 6l12 12M18 6L6 18",
  bug: "M9 7a3 3 0 0 1 6 0M8 9h8v5a4 4 0 0 1-8 0zM4 10h4M16 10h4M5 19l3-3M19 19l-3-3",
  question: "M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 18h.01",
  report: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 3-5 6-5s6 2 6 5M18 7v5M18 15h.01",
  other: "M5 12h.01M12 12h.01M19 12h.01",
  appeal: "M4 5h16v11H9l-5 4z",
  camera: "M4 8h3l2-2h6l2 2h3v11H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  check: "M5 12l5 5 9-10",
};
const PLACEHOLDERS = {
  bug: "Qu’as-tu fait, et que s’est-il passé ?",
  question: "Pose ta question…",
  report: "Raconte ce qui s’est passé : où, quand…",
  other: "Écris ton message…",
  appeal: "Explique ce qui s’est passé…",
};

const MESSAGE_MAX = 1000;
const BASE_CATEGORIES = [
  { id: "bug", label: "Bug", hint: "Quelque chose ne marche pas" },
  { id: "question", label: "Question", hint: "Besoin d’aide" },
  { id: "report", label: "Un souci avec quelqu’un", hint: "Message privé, groupe, comportement" },
  { id: "other", label: "Autre", hint: "Idées d’amélioration, un avis, autre chose" },
];

// Membre suspendu ou banni : un choix en plus, mis en premier, pour s'expliquer.
const APPEAL = { id: "appeal", label: "M’expliquer", hint: "À propos de ma suspension ou de mon bannissement" };
const sanction = ref(null);
const myRequests = ref([]);
const punished = computed(() => Boolean(sanctionState(sanction.value)));
const CATEGORIES = computed(() => (punished.value ? [APPEAL, ...BASE_CATEGORIES] : BASE_CATEGORIES));
const appealOpen = computed(() => myRequests.value.some(item => item.category === "appeal" && item.status !== "done"));
const appealWaiting = computed(() => category.value === "appeal" && appealOpen.value);
let stops = [];

const category = ref("question");
const message = ref("");
const aboutPseudo = ref("");
// Captures d'écran (facultatives) : aperçu local, envoyées seulement quand on clique sur « Envoyer ».
const shots = ref([]);
const shotError = ref("");
// Une capture n'aide que pour un bug ou un souci avec quelqu'un.
const canAttach = computed(() => category.value === "bug" || category.value === "report");
const addShots = event => {
  shotError.value = "";
  for (const file of Array.from(event.target.files || [])) {
    if (shots.value.length >= SUPPORT_SCREENSHOTS_MAX) { shotError.value = `${SUPPORT_SCREENSHOTS_MAX} captures au maximum.`; break; }
    if (!file.type.startsWith("image/")) { shotError.value = "Choisis une image."; continue; }
    if (file.size > 15 * 1024 * 1024) { shotError.value = "Cette image est trop lourde (15 Mo maximum)."; continue; }
    shots.value.push({ file, preview: URL.createObjectURL(file) });
  }
  event.target.value = "";
};
const removeShot = index => { URL.revokeObjectURL(shots.value[index].preview); shots.value.splice(index, 1); shotError.value = ""; };
// Personne concernée : on tape les premières lettres, on voit les pseudos correspondants, on choisit le bon.
const picked = ref(null);
const suggestions = ref([]);
const searching = ref(false);
const searched = ref(false);
let searchTimer = 0;
let searchId = 0;
const defaultPhoto = DEFAULT_PROFILE_PHOTO;

watch(aboutPseudo, value => {
  clearTimeout(searchTimer);
  if (picked.value && picked.value.pseudo !== value) picked.value = null;
  const term = value.trim();
  if (picked.value || term.length < 2) { suggestions.value = []; searching.value = false; searched.value = false; return; }
  const current = ++searchId;
  searching.value = true;
  searchTimer = setTimeout(async () => {
    try {
      const found = await searchUsers(term, auth.currentUser?.uid);
      if (current === searchId) { suggestions.value = found.slice(0, 5); searched.value = true; }
    } catch {
      if (current === searchId) { suggestions.value = []; searched.value = true; }
    } finally {
      if (current === searchId) searching.value = false;
    }
  }, 250);
});
const pick = member => { picked.value = member; aboutPseudo.value = member.pseudo; suggestions.value = []; searched.value = false; };
const busy = ref(false);
const sent = ref(false);
const errorMessage = ref("");

const remaining = computed(() => MESSAGE_MAX - message.value.length);
const canSend = computed(() => message.value.trim().length >= 10 && !busy.value && !appealWaiting.value && (category.value !== "report" || Boolean(picked.value)));

const onKey = event => { if (event.key === "Escape" && !busy.value) emit("close"); };
onMounted(() => {
  document.addEventListener("keydown", onKey);
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  stops = [
    subscribeMySanction(uid, value => { sanction.value = value; }),
    subscribeMyRequests(uid, list => { myRequests.value = list; }, () => {}),
  ];
});
onBeforeUnmount(() => stops.forEach(stop => stop?.()));
// Le choix « M'expliquer » est présélectionné dès qu'on sait que le compte est sanctionné.
watch(punished, value => {
  if (value) category.value = "appeal";
  else if (category.value === "appeal") category.value = "question";
});
onBeforeUnmount(() => { document.removeEventListener("keydown", onKey); clearTimeout(searchTimer); shots.value.forEach(shot => URL.revokeObjectURL(shot.preview)); });

async function submit() {
  if (!canSend.value) return;
  busy.value = true;
  errorMessage.value = "";
  try {
    const screenshots = [];
    if (canAttach.value) for (const shot of shots.value) screenshots.push(await uploadScreenshot(shot.file));
    await props.send({ category: category.value, message: message.value.trim(), aboutPseudo: category.value === "report" ? aboutPseudo.value.trim() : "", screenshots });
    sent.value = true;
  } catch (error) {
    errorMessage.value = error?.message || "Impossible d’envoyer ton message. Réessaie dans un instant.";
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="contact-backdrop" @click.self="!busy && emit('close')">
    <form class="contact-dialog" role="dialog" aria-modal="true" aria-labelledby="contact-title" @submit.prevent="submit">
      <div v-if="sent" class="contact-sent" role="status">
        <span class="contact-sent-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="ICONS.check" /></svg></span>
        <h2 id="contact-title">Message envoyé</h2>
        <p>Merci ! Le staff lira ton message et te répondra dès que possible, dans « Mes échanges avec le staff ».</p>
        <button type="button" class="contact-primary" @click="openInbox">Voir mes échanges</button>
        <button type="button" class="contact-quiet" @click="emit('close')">Fermer</button>
      </div>

      <template v-else>
        <header>
          <button type="button" class="contact-round" aria-label="Fermer" :disabled="busy" @click="emit('close')"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.close" /></svg></button>
          <div><h2 id="contact-title">Contacter le staff</h2><p>Réponse dans « Mes échanges avec le staff »</p></div>
        </header>
        <div class="contact-body">
          <fieldset class="contact-categories">
            <legend>C’est à propos de quoi ?</legend>
            <label v-for="item in CATEGORIES" :key="item.id" :class="{ active: category === item.id, appeal: item.id === 'appeal' }">
              <input v-model="category" type="radio" name="contact-category" :value="item.id" :disabled="busy" />
              <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS[item.id]" /></svg>
              <span><strong>{{ item.label }}</strong><small>{{ item.hint }}</small></span>
            </label>
          </fieldset>
          <p v-if="appealWaiting" class="contact-tip" role="status">Tu as déjà une explication en cours. Continue dans « Mes échanges avec le staff » (Paramètres, Aide).</p>
          <p v-else-if="category === 'appeal'" class="contact-tip" role="note">Prends ton temps : tu peux expliquer ce qui s’est passé, présenter des excuses ou dire pourquoi tu penses que c’est une erreur. Le staff te lira.</p>
          <div v-if="category === 'report'" class="contact-block contact-who">
            <label class="contact-label" for="contact-about">Pseudo de la personne concernée</label>
            <div class="contact-box contact-search">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.search" /></svg>
              <input id="contact-about" v-model="aboutPseudo" type="text" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Tape les premières lettres" :disabled="busy" />
            </div>
            <ul v-if="suggestions.length" class="contact-suggest" role="listbox" aria-label="Membres correspondants">
              <li v-for="member in suggestions" :key="member.id">
                <button type="button" role="option" @click="pick(member)">
                  <img :src="member.photo || defaultPhoto" :alt="'Photo de ' + member.pseudo" />
                  <span><strong>{{ member.pseudo }}</strong><small>{{ member.bio || "Membre de la communauté" }}</small></span>
                </button>
              </li>
            </ul>
            <p v-if="picked" class="contact-who-ok" role="status">✓ {{ picked.pseudo }} sera indiqué au staff</p>
            <p v-else-if="searching" class="contact-note">Recherche…</p>
            <p v-else-if="searched && !suggestions.length" class="contact-note">Aucun membre avec ce pseudo. Vérifie l’orthographe.</p>
            <p v-else class="contact-note">Choisis son pseudo dans la liste pour être sûr que c’est la bonne personne.</p>
            <details class="contact-tip">
              <summary>Tu n’as rien à prouver, raconte simplement</summary>
              Dis-nous qui, où et quand : on est là pour t’écouter. Pour signaler une <strong>publication</strong> ou un <strong>profil</strong>, tu peux aussi utiliser le bouton « Signaler » directement dessus : le staff voit alors exactement le contenu.
            </details>
          </div>
          <div class="contact-block">
            <label class="contact-label" for="contact-message">Ton message</label>
            <div class="contact-box">
              <textarea id="contact-message" v-model="message" :maxlength="MESSAGE_MAX" rows="6" :placeholder="PLACEHOLDERS[category]" :disabled="busy"></textarea>
              <p class="contact-count" :class="{ low: remaining < 100 }"><span>{{ message.trim().length < 10 ? "10 caractères minimum" : "" }}</span><span>{{ message.length }}/{{ MESSAGE_MAX }}</span></p>
            </div>
          </div>
          <div v-if="canAttach" class="contact-block">
            <span class="contact-label">Captures d’écran (facultatif)</span>
            <div class="contact-shots">
              <div v-for="(shot, index) in shots" :key="shot.preview" class="contact-shot">
                <img :src="shot.preview" alt="Capture d’écran ajoutée" />
                <button type="button" aria-label="Retirer cette capture" :disabled="busy" @click="removeShot(index)">×</button>
              </div>
              <label v-if="shots.length < SUPPORT_SCREENSHOTS_MAX" class="contact-shots-add" :class="{ disabled: busy }">
                <input type="file" accept="image/*" multiple aria-label="Ajouter une capture d’écran" :disabled="busy" @change="addShots" />
                <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS.camera" /></svg>
                <small>{{ shots.length }}/{{ SUPPORT_SCREENSHOTS_MAX }}</small>
              </label>
            </div>
            <p class="contact-note">Une capture nous aide à t’aider plus vite. Cache les informations privées.</p>
            <p v-if="shotError" class="contact-error" role="alert">{{ shotError }}</p>
          </div>
        </div>
        <footer>
          <p v-if="errorMessage" class="contact-error" role="alert">{{ errorMessage }}</p>
          <button type="submit" class="contact-primary" :disabled="!canSend">{{ busy ? "Envoi…" : "Envoyer" }}</button>
          <p class="contact-note">Ton pseudo et ton e-mail sont joints au message.</p>
        </footer>
      </template>
    </form>
  </div>
</template>

<style scoped>
.contact-backdrop { --page: #f4f6f1; --card: #fff; --raised: #e9ede5; --line: #e2e7dd; --text: #15251e; --muted: #6d7b73; --accent: #5f9420; --pick: #c9ef74; --pick-text: #19382f; --red: #a3402f; --redbg: #fbe9e4; --amber: #5a4a12; --amberbg: #fff6d6; position: fixed; inset: 0; z-index: 150; display: grid; place-items: center; padding: 16px; background: rgba(10,18,13,.55); }
.contact-dialog { display: flex; width: min(100%, 480px); height: min(92svh, 760px); flex-direction: column; overflow: hidden; border-radius: 24px; color: var(--text); background: var(--page); box-shadow: 0 20px 60px rgba(0,0,0,.25); font-family: 'DM Sans', sans-serif; }
button { font-family: inherit; -webkit-tap-highlight-color: transparent; }
button:focus-visible, summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
svg { width: 20px; height: 20px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
header { display: flex; align-items: center; gap: 10px; padding: 16px 16px 12px; }
header div { min-width: 0; }
h2 { margin: 0; color: var(--text); font: 600 18px/1.2 'Space Grotesk', sans-serif; }
header p { margin: 2px 0 0; color: var(--muted); font-size: 12px; }
.contact-round { display: grid; width: 36px; height: 36px; flex: none; place-items: center; border: 0; border-radius: 12px; color: var(--text); background: var(--card); cursor: pointer; }
.contact-body { display: flex; flex: 1; min-height: 0; flex-direction: column; gap: 14px; padding: 0 16px 16px; overflow-y: auto; scrollbar-width: none; }
.contact-body::-webkit-scrollbar { display: none; }
.contact-body > * { flex: none; }
.contact-categories { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 0; padding: 0; border: 0; }
.contact-categories legend, .contact-label { display: block; margin: 0 4px 8px; padding: 0; color: var(--muted); font-size: 12px; }
.contact-categories label { position: relative; display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 16px; background: var(--card); cursor: pointer; transition: background .15s ease, color .15s ease; }
.contact-categories label span { display: grid; gap: 2px; }
.contact-categories strong { font-size: 13px; font-weight: 600; line-height: 1.3; }
.contact-categories small { color: var(--muted); font-size: 11px; line-height: 1.35; }
.contact-categories label.active, .contact-categories label.active small { color: var(--pick-text); }
.contact-categories label.active { background: var(--pick); }
.contact-categories label.appeal { grid-column: 1 / -1; flex-direction: row; align-items: center; gap: 12px; color: var(--red); background: var(--redbg); }
.contact-categories label.appeal small { color: var(--red); }
.contact-categories label.appeal.active { outline: 2px solid var(--red); outline-offset: -2px; }
.contact-categories label:focus-within { outline: 2px solid var(--accent); outline-offset: 2px; }
.contact-categories input { position: absolute; opacity: 0; pointer-events: none; }
.contact-box { border: 1px solid transparent; border-radius: 18px; background: var(--card); }
.contact-box:focus-within { border-color: var(--accent); }
.contact-box input, .contact-box textarea { width: 100%; min-width: 0; box-sizing: border-box; border: 0; border-radius: 18px; outline: 0; box-shadow: none; color: var(--text); background: transparent; font: 15px/1.5 'DM Sans', sans-serif; }
.contact-box textarea { display: block; min-height: 150px; padding: 14px 14px 4px; resize: none; }
.contact-search { display: flex; align-items: center; gap: 10px; padding-left: 14px; color: var(--muted); }
.contact-search input { padding: 12px 12px 12px 0; }
.contact-count { display: flex; justify-content: space-between; gap: 8px; margin: 0; padding: 0 14px 10px; color: var(--muted); font-size: 11px; font-variant-numeric: tabular-nums; }
.contact-count.low span:last-child { color: var(--red); }
.contact-note { margin: 6px 4px 0; color: var(--muted); font-size: 12px; line-height: 1.45; }
.contact-who-ok { margin: 6px 4px 0; color: var(--accent); font-size: 12px; font-weight: 700; }
.contact-suggest { display: grid; gap: 2px; margin: 6px 0 0; padding: 6px; border-radius: 18px; list-style: none; background: var(--card); }
.contact-suggest button { display: flex; width: 100%; align-items: center; gap: 10px; padding: 8px; border: 0; border-radius: 12px; color: var(--text); background: transparent; text-align: left; cursor: pointer; }
.contact-suggest button:hover, .contact-suggest button:focus-visible { background: var(--raised); outline: none; }
.contact-suggest img { width: 32px; height: 32px; flex: none; border-radius: 50%; object-fit: cover; }
.contact-suggest span { display: grid; min-width: 0; }
.contact-suggest strong { font-size: 13px; }
.contact-suggest small { overflow: hidden; color: var(--muted); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.contact-tip { margin: 0; padding: 10px 12px; border-radius: 14px; color: var(--amber); background: var(--amberbg); font-size: 12px; line-height: 1.5; }
details.contact-tip { margin-top: 10px; }
.contact-tip summary { font-weight: 600; cursor: pointer; }
.contact-shots { display: flex; flex-wrap: wrap; gap: 8px; }
.contact-shot { position: relative; width: 72px; height: 72px; }
.contact-shot img { width: 100%; height: 100%; border-radius: 14px; object-fit: cover; }
.contact-shot button { position: absolute; top: -6px; right: -6px; width: 24px; height: 24px; border: 0; border-radius: 50%; color: var(--page); background: var(--text); font-size: 15px; line-height: 1; cursor: pointer; }
.contact-shots-add { position: relative; display: grid; width: 72px; height: 72px; place-content: center; justify-items: center; gap: 4px; border: 1px dashed var(--line); border-radius: 14px; color: var(--muted); background: var(--card); cursor: pointer; }
.contact-shots-add small { font-size: 11px; }
.contact-shots-add:focus-within { border-color: var(--accent); }
.contact-shots-add.disabled { opacity: .5; cursor: not-allowed; }
.contact-shots-add input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.contact-error { margin: 6px 0; color: var(--red); font-size: 12px; text-align: center; }
footer { padding: 10px 16px calc(12px + env(safe-area-inset-bottom)); border-top: 1px solid var(--line); }
footer .contact-note { margin-top: 8px; font-size: 11px; text-align: center; }
.contact-primary { width: 100%; padding: 14px; border: 0; border-radius: 16px; color: var(--pick-text); background: var(--pick); font-size: 15px; font-weight: 700; cursor: pointer; }
.contact-primary:disabled { color: var(--muted); background: var(--raised); cursor: not-allowed; }
.contact-round:disabled { opacity: .5; cursor: not-allowed; }
.contact-sent { display: grid; flex: 1; align-content: center; justify-items: center; gap: 10px; padding: 24px 28px; text-align: center; }
.contact-sent-icon { display: grid; width: 64px; height: 64px; place-items: center; border-radius: 22px; color: var(--pick-text); background: var(--pick); animation: contact-pop .4s ease-out; }
.contact-sent-icon svg { width: 28px; height: 28px; stroke-width: 2; }
.contact-sent p { max-width: 320px; margin: 0 0 14px; color: var(--muted); font-size: 14px; line-height: 1.5; }
.contact-quiet { padding: 8px 16px; border: 0; color: var(--muted); background: none; font-size: 13px; font-weight: 600; cursor: pointer; }
@keyframes contact-pop { 0% { transform: scale(.4); opacity: 0; } 70% { transform: scale(1.12); } 100% { transform: scale(1); opacity: 1; } }
@media (max-width: 600px) {
  .contact-backdrop { padding: 0; }
  .contact-dialog { width: 100%; height: 100%; border-radius: 0; box-shadow: none; }
  header { padding-top: calc(16px + env(safe-area-inset-top)); }
}
</style>

<style>
/* Mode sombre (hors du bloc « scoped », sinon Vue supprime le nom du composant dans le sélecteur). */
html[data-theme="dark"] .contact-backdrop { --page: #07080d; --card: #11131c; --raised: #1a1d29; --line: #2a2e40; --text: #f4f6ff; --muted: #9097b5; --accent: #8b9bff; --pick: #8b9bff; --pick-text: #07080d; --red: #ff8296; --redbg: #3a1620; --amber: #ffc561; --amberbg: #36270c; background: rgba(0,0,0,.7); }
/* Pendant la saisie, aucun fond clair ne doit apparaître. */
html[data-theme="dark"] .contact-dialog .contact-box input, html[data-theme="dark"] .contact-dialog .contact-box textarea { border: 0; color: #f4f6ff; background: transparent; }
</style>
