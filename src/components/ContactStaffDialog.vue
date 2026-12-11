<script setup>
import { sanctionState } from "../utils/staffInbox";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { auth } from "../firebase";
import { searchUsers } from "../services/socialService";
import { SUPPORT_SCREENSHOTS_MAX, subscribeMyRequests, subscribeMySanction, uploadScreenshot } from "../services/supportService";
import { DEFAULT_PROFILE_PHOTO } from "../stores/userStore";

// `send` : fonction asynchrone fournie par la page ({ category, message }) ; elle lève une erreur en cas d'échec.
const props = defineProps({ send: { type: Function, required: true } });
const emit = defineEmits(["close"]);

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
      <header>
        <h2 id="contact-title">Contacter le staff</h2>
        <button type="button" aria-label="Fermer" :disabled="busy" @click="emit('close')">×</button>
      </header>

      <div v-if="sent" class="contact-sent" role="status">
        <span class="contact-sent-icon" aria-hidden="true">✓</span>
        <strong>Message envoyé</strong>
        <p>Merci ! Le staff lira ton message et te répondra dès que possible, dans « Mes échanges avec le staff » (Paramètres, Aide).</p>
        <button type="button" class="contact-primary" @click="emit('close')">Fermer</button>
      </div>

      <template v-else>
        <div class="contact-body">
          <p class="contact-intro">Un souci, une question, un contenu à signaler ? Écris-nous : le staff te répondra dans « Mes échanges avec le staff » (Paramètres, Aide).</p>
          <fieldset class="contact-categories">
            <legend>Sujet</legend>
            <label v-for="item in CATEGORIES" :key="item.id" :class="{ active: category === item.id, appeal: item.id === 'appeal' }">
              <input v-model="category" type="radio" name="contact-category" :value="item.id" :disabled="busy" />
              <strong>{{ item.label }}</strong>
              <small>{{ item.hint }}</small>
            </label>
          </fieldset>
          <p v-if="appealWaiting" class="contact-tip" role="status">Tu as déjà une explication en cours. Continue dans « Mes échanges avec le staff » (Paramètres, Aide).</p>
          <p v-else-if="category === 'appeal'" class="contact-tip" role="note">Prends ton temps : tu peux expliquer ce qui s’est passé, présenter des excuses ou dire pourquoi tu penses que c’est une erreur. Le staff te lira.</p>
          <p v-if="category === 'report'" class="contact-tip" role="note">Tu n’as rien à prouver : raconte-nous ce qui s’est passé (qui, où, quand), on est là pour t’écouter. Pour signaler une <strong>publication</strong> ou un <strong>profil</strong>, tu peux aussi utiliser le bouton « Signaler » directement dessus : le staff voit alors exactement le contenu.</p>
          <div v-if="category === 'report'" class="contact-field contact-who">
            <label for="contact-about">Pseudo de la personne concernée</label>
            <input id="contact-about" v-model="aboutPseudo" type="text" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Tape les premières lettres de son pseudo" :disabled="busy" />
            <ul v-if="suggestions.length" class="contact-suggest" role="listbox" aria-label="Membres correspondants">
              <li v-for="member in suggestions" :key="member.id">
                <button type="button" role="option" @click="pick(member)">
                  <img :src="member.photo || defaultPhoto" :alt="'Photo de ' + member.pseudo" />
                  <span><strong>{{ member.pseudo }}</strong><small>{{ member.bio || "Membre de la communauté" }}</small></span>
                </button>
              </li>
            </ul>
            <p v-if="picked" class="contact-who-ok" role="status">✓ {{ picked.pseudo }} sera indiqué au staff</p>
            <p v-else-if="searching" class="contact-who-note">Recherche…</p>
            <p v-else-if="searched && !suggestions.length" class="contact-who-note">Aucun membre avec ce pseudo. Vérifie l’orthographe.</p>
            <p v-else class="contact-who-note">Choisis son pseudo dans la liste pour être sûr que c’est la bonne personne.</p>
          </div>
          <label class="contact-field">Ton message
            <textarea v-model="message" :maxlength="MESSAGE_MAX" rows="6" placeholder="Décris ce qui se passe, avec le plus de détails possible…" :disabled="busy"></textarea>
            <span class="contact-count" :class="{ low: remaining < 100 }">{{ remaining }} caractères restants</span>
          </label>
          <div v-if="canAttach" class="contact-shots">
            <span class="contact-shots-title">Ajouter une capture d’écran (si tu en as)</span>
            <p class="contact-who-note">Une capture nous aide à mieux comprendre et à t’aider plus vite. Ne montre que ce qui est nécessaire et cache les informations privées.</p>
            <ul v-if="shots.length" class="contact-shots-list">
              <li v-for="(shot, index) in shots" :key="shot.preview">
                <img :src="shot.preview" alt="Capture d’écran ajoutée" />
                <button type="button" aria-label="Retirer cette capture" :disabled="busy" @click="removeShot(index)">×</button>
              </li>
            </ul>
            <label v-if="shots.length < SUPPORT_SCREENSHOTS_MAX" class="contact-shots-add" :class="{ disabled: busy }">
              <input type="file" accept="image/*" multiple :disabled="busy" @change="addShots" />
              + Ajouter une capture ({{ shots.length }}/{{ SUPPORT_SCREENSHOTS_MAX }})
            </label>
            <p v-if="shotError" class="contact-error" role="alert">{{ shotError }}</p>
          </div>
          <p class="contact-hint">Ton pseudo et ton adresse e-mail sont joints au message pour qu’on puisse te répondre.</p>
          <p v-if="errorMessage" class="contact-error" role="alert">{{ errorMessage }}</p>
        </div>
        <footer>
          <button type="button" class="contact-ghost" :disabled="busy" @click="emit('close')">Annuler</button>
          <button type="submit" class="contact-primary" :disabled="!canSend">{{ busy ? "Envoi…" : "Envoyer" }}</button>
        </footer>
      </template>
    </form>
  </div>
</template>

<style scoped>
.contact-backdrop { position: fixed; inset: 0; z-index: 150; display: grid; place-items: center; padding: 16px; background: rgba(10,18,13,.55); }
.contact-dialog { display: flex; width: min(100%, 460px); max-height: 92svh; flex-direction: column; overflow: hidden; border-radius: 8px; color: #23332d; background: #fff; box-shadow: 0 20px 60px rgba(0,0,0,.25); font-family: 'DM Sans', sans-serif; }
.contact-dialog header { display: flex; align-items: center; justify-content: space-between; padding: 16px 18px; border-bottom: 1px solid #e6ebe5; }
.contact-dialog h2 { margin: 0; color: #19382f; font: 600 17px 'Space Grotesk', sans-serif; }
.contact-dialog header button { width: 30px; height: 30px; border: 0; border-radius: 50%; color: #68766f; background: transparent; font-size: 22px; line-height: 1; cursor: pointer; }
.contact-body { display: grid; gap: 14px; padding: 16px 18px; overflow-y: auto; }
.contact-intro { margin: 0; color: #5d6d64; font-size: 13px; line-height: 1.5; }
.contact-categories { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 0; padding: 0; border: 0; }
.contact-categories legend { margin-bottom: 6px; padding: 0; color: #66776c; font-size: 12px; font-weight: 700; }
.contact-categories label { display: grid; gap: 1px; padding: 10px 12px; border: 1px solid #dfe6dc; border-radius: 6px; background: #f8faf7; cursor: pointer; transition: border-color .15s ease, background .15s ease, box-shadow .15s ease; }
.contact-categories label:hover { border-color: #b7c9b3; }
.contact-categories label.active { border-color: #7fae5a; background: #f1f9e4; box-shadow: 0 0 0 3px rgba(127,174,90,.16); }
.contact-categories label.appeal { grid-column: 1 / -1; border-color: #d98d82; }
.contact-categories input { position: absolute; opacity: 0; pointer-events: none; }
.contact-categories strong { color: #263c31; font-size: 13px; }
.contact-categories small { color: #7d8b81; font-size: 11px; line-height: 1.35; }
.contact-field { display: grid; gap: 6px; color: #66776c; font-size: 12px; font-weight: 700; }
.contact-field input { width: 100%; box-sizing: border-box; padding: 11px 12px; border: 1px solid #dfe6dc; border-radius: 6px; color: #23332d; background: #f8faf7; font: 14px 'DM Sans', sans-serif; }
.contact-field input:focus { outline: none; border-color: #4b826d; background: #fff; box-shadow: 0 0 0 3px rgba(75,130,109,.13); }
.contact-shots { display: grid; gap: 8px; }
.contact-shots-title { color: #66776c; font-size: 12px; font-weight: 700; }
.contact-shots-list { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; list-style: none; }
.contact-shots-list li { position: relative; width: 84px; height: 84px; }
.contact-shots-list img { width: 100%; height: 100%; border: 1px solid #dfe6dc; border-radius: 6px; object-fit: cover; }
.contact-shots-list button { position: absolute; top: -6px; right: -6px; width: 22px; height: 22px; border: 0; border-radius: 50%; color: #fff; background: #4f5f56; font-size: 15px; line-height: 1; cursor: pointer; }
.contact-shots-add { justify-self: start; padding: 9px 12px; border: 1px dashed #b7c9b3; border-radius: 6px; color: #2f6b4a; background: #f8faf7; font-size: 12px; font-weight: 700; cursor: pointer; }
.contact-shots-add.disabled { opacity: .5; cursor: not-allowed; }
.contact-shots-add input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.contact-who { position: relative; }
.contact-who label { color: #66776c; font-size: 12px; font-weight: 700; }
.contact-who-note { margin: 0; color: #7d8b81; font-size: 12px; font-weight: 500; }
.contact-who-ok { margin: 0; color: #1f5a45; font-size: 12px; font-weight: 700; }
.contact-suggest { display: grid; gap: 2px; margin: 0; padding: 4px; border: 1px solid #dfe6dc; border-radius: 6px; list-style: none; background: #fff; }
.contact-suggest button { display: flex; width: 100%; align-items: center; gap: 10px; padding: 7px 8px; border: 0; border-radius: 5px; background: transparent; text-align: left; cursor: pointer; }
.contact-suggest button:hover, .contact-suggest button:focus-visible { background: #f1f9e4; outline: none; }
.contact-suggest img { width: 32px; height: 32px; flex: 0 0 auto; border-radius: 50%; object-fit: cover; }
.contact-suggest span { display: grid; min-width: 0; }
.contact-suggest strong { color: #263c31; font-size: 13px; }
.contact-suggest small { overflow: hidden; color: #7d8b81; font-size: 11px; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.contact-field textarea { width: 100%; min-height: 120px; box-sizing: border-box; padding: 11px 12px; border: 1px solid #dfe6dc; border-radius: 6px; color: #23332d; background: #f8faf7; font: 14px/1.5 'DM Sans', sans-serif; resize: vertical; }
.contact-field textarea:focus { outline: none; border-color: #4b826d; background: #fff; box-shadow: 0 0 0 3px rgba(75,130,109,.13); }
.contact-count { justify-self: end; color: #8a978e; font-size: 11px; font-weight: 500; }
.contact-count.low { color: #a64e43; }
.contact-tip { margin: 0; padding: 10px 12px; border-radius: 6px; color: #5a4a12; background: #fff6d6; font-size: 12px; line-height: 1.5; }
.contact-hint { margin: 0; color: #7d8b81; font-size: 12px; line-height: 1.5; }
.contact-error { margin: 0; color: #a64e43; font-size: 12px; }
.contact-dialog footer { display: flex; justify-content: flex-end; gap: 8px; padding: 14px 18px; border-top: 1px solid #e6ebe5; }
.contact-dialog footer button, .contact-sent button { padding: 10px 16px; border: 0; border-radius: 5px; font-size: 13px; font-weight: 700; cursor: pointer; }
.contact-ghost { color: #4f5f56; background: #edf1ec; }
.contact-primary { color: #19382f; background: #c9ef74; }
.contact-dialog button:disabled { opacity: .5; cursor: not-allowed; }
.contact-sent { display: grid; justify-items: center; gap: 8px; padding: 30px 24px 26px; text-align: center; }
.contact-sent-icon { display: grid; width: 52px; height: 52px; place-items: center; border-radius: 50%; color: #19382f; background: #c9ef74; font-size: 26px; font-weight: 700; animation: contact-pop .4s ease-out; }
.contact-sent strong { color: #19382f; font: 600 17px 'Space Grotesk', sans-serif; }
.contact-sent p { max-width: 320px; margin: 0 0 8px; color: #5d6d64; font-size: 13px; line-height: 1.5; }
@keyframes contact-pop { 0% { transform: scale(.4); opacity: 0; } 70% { transform: scale(1.12); } 100% { transform: scale(1); opacity: 1; } }
@media (max-width: 480px) { .contact-categories { grid-template-columns: 1fr 1fr; } }
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .contact-backdrop { background: rgba(0,0,0,0.70); }
html[data-theme="dark"] .contact-dialog { color: #f4f6ff; }
html[data-theme="dark"] .contact-dialog h2 { color: #f4f6ff; }
html[data-theme="dark"] .contact-dialog header button { color: #c9cee4; }
html[data-theme="dark"] .contact-intro { color: #c9cee4; }
html[data-theme="dark"] .contact-categories legend { color: #c9cee4; }
html[data-theme="dark"] .contact-categories label:hover { border-color: #2a2e40; }
html[data-theme="dark"] .contact-categories label.active { box-shadow: 0 0 0 3px rgba(139,155,255,0.16); }
html[data-theme="dark"] .contact-categories small { color: #9097b5; }
html[data-theme="dark"] .contact-field { color: #c9cee4; }
html[data-theme="dark"] .contact-field input { border: 1px solid #2a2e40; color: #f4f6ff; }
html[data-theme="dark"] .contact-shots-title { color: #c9cee4; }
html[data-theme="dark"] .contact-shots-list img { border: 1px solid #2a2e40; }
html[data-theme="dark"] .contact-shots-add { border: 1px dashed #2a2e40; color: #aab5ff; }
html[data-theme="dark"] .contact-who label { color: #c9cee4; }
html[data-theme="dark"] .contact-who-note { color: #9097b5; }
html[data-theme="dark"] .contact-who-ok { color: #f4f6ff; }
html[data-theme="dark"] .contact-suggest small { color: #9097b5; }
html[data-theme="dark"] .contact-field textarea { border: 1px solid #2a2e40; color: #f4f6ff; }
html[data-theme="dark"] .contact-count { color: #9097b5; }
html[data-theme="dark"] .contact-hint { color: #9097b5; }
html[data-theme="dark"] .contact-ghost { color: #c9cee4; }
html[data-theme="dark"] .contact-primary { color: #07080d; background: #8b9bff; }
</style>

<style>
/* Mode sombre (hors du bloc « scoped », sinon Vue supprime le nom du composant dans le sélecteur). */
html[data-theme="dark"] .contact-dialog { color: #f4f6ff; background: #000000; }
html[data-theme="dark"] .contact-dialog h2, html[data-theme="dark"] .contact-sent strong, html[data-theme="dark"] .contact-categories strong { color: #f4f6ff; }
html[data-theme="dark"] .contact-dialog header, html[data-theme="dark"] .contact-dialog footer { border-color: #2a2e40; }
html[data-theme="dark"] .contact-intro, html[data-theme="dark"] .contact-sent p { color: #9097b5; }
html[data-theme="dark"] .contact-categories label { border-color: #2a2e40; background: #11131c; }
html[data-theme="dark"] .contact-categories label.active { border-color: #46519a; background: #232a55; }
html[data-theme="dark"] .contact-suggest { border-color: #2a2e40; background: #11131c; }
html[data-theme="dark"] .contact-suggest button:hover { background: #232a55; }
html[data-theme="dark"] .contact-suggest strong { color: #f4f6ff; }
html[data-theme="dark"] .contact-who-ok { color: #aab5ff; }
html[data-theme="dark"] .contact-field input, html[data-theme="dark"] .contact-field textarea { border-color: #2a2e40; color: #f4f6ff; background: #11131c; }
/* Pendant la saisie : la règle « focus » claire est plus forte, il faut la remplacer ici sinon le fond devient blanc. */
html[data-theme="dark"] .contact-dialog .contact-field input:focus, html[data-theme="dark"] .contact-dialog .contact-field textarea:focus { border-color: #46519a; background: #11131c; }
html[data-theme="dark"] .contact-tip { color: #ffc561; background: #36270c; }
html[data-theme="dark"] .contact-ghost { color: #f4f6ff; background: #1a1d29; }
html[data-theme="dark"] .contact-primary { color: #f4f6ff; background: #232a55; }
html[data-theme="dark"] .contact-sent-icon { color: #f4f6ff; background: #232a55; }
</style>
