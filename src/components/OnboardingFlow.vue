<script setup>
// Questions de départ, en plein écran : genres aimés, façon de regarder, lecture. Tout est facultatif.
// Les réponses restent sur l'appareil (voir prefsService) et servent à choisir ce qu'on propose.
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { GENRES, STYLES, fetchGenreCovers } from "../services/animeService";
import { prefs, savePrefs } from "../services/prefsService";

const emit = defineEmits(["done"]);
const logo = `${import.meta.env.BASE_URL}icon-192.png`;

const step = ref(1); // 1 genres, 2 façon de regarder, 3 lecture, 4 « c'est prêt »
const genres = ref([...prefs.value.genres]);
const how = ref([...prefs.value.how]);
const reads = ref([...prefs.value.reads]);
const covers = ref({});
let timer;
let controller;

const HOW = [
  { id: "simul", emoji: "⚡", title: "Je suis chaque épisode", text: "Dès sa sortie, pour ne rien rater ni me faire spoiler" },
  { id: "binge", emoji: "🍿", title: "J’enchaîne d’un coup", text: "J’attends la fin de la saison pour tout regarder" },
  { id: "gem", emoji: "💎", title: "Je cherche des pépites", text: "Les animés dont personne ne parle encore" },
  { id: "old", emoji: "📼", title: "Je reviens aux classiques", text: "Les grands animés que j’adore revoir" },
];
const READS = [
  { id: "manga", emoji: "📚", title: "Des mangas", text: "Papier ou numérique, en version officielle" },
  { id: "scan", emoji: "💬", title: "Des chapitres, entre fans", text: "Pour en discuter sans se faire spoiler" },
  { id: "none", emoji: "🎬", title: "Surtout des animés", text: "Je ne lis pas vraiment" },
];

// Dans le gabarit, Vue donne le tableau et non la référence : on passe donc le nom de la liste.
const lists = { genres, how, reads };
const toggle = (name, id) => { const list = lists[name]; list.value = list.value.includes(id) ? list.value.filter(item => item !== id) : [...list.value, id]; };
const toggleRead = id => {
  if (id === "none") { reads.value = reads.value.includes("none") ? [] : ["none"]; return; }
  reads.value = reads.value.filter(item => item !== "none");
  toggle("reads", id);
};

const finish = (keep = true) => {
  savePrefs({ genres: keep ? genres.value : [], how: keep ? how.value : [], reads: keep ? reads.value : [], done: true });
  step.value = 4;
  timer = setTimeout(() => emit("done"), 2300);
};
const skipAll = () => finish(false);
const genreCount = computed(() => (genres.value.length ? `${genres.value.length} choisi${genres.value.length > 1 ? "s" : ""}` : "Choisis-en au moins 1"));

onMounted(async () => {
  controller = new AbortController();
  try { covers.value = await fetchGenreCovers(controller.signal); } catch { /* les tuiles s'affichent sans image */ }
});
onBeforeUnmount(() => { clearTimeout(timer); controller?.abort(); });
</script>

<template>
  <div class="cz cz-ob" role="dialog" aria-modal="true" aria-label="Quelques questions pour personnaliser ton accueil">
    <div class="cz-ob-brand" aria-hidden="true"><img :src="logo" alt="" /><span>Animecle<i>.</i></span></div>
    <div :key="step" class="cz-ob-in">
      <template v-if="step < 4">
        <div class="cz-prog" aria-hidden="true"><i v-for="n in 3" :key="n" :data-on="step >= n ? '' : null"></i></div>

        <template v-if="step === 1">
          <h2>Tu aimes quoi ?</h2>
          <p class="cz-ob-sub">Touche les genres qui te parlent. On te proposera des animés et des mangas dans ce style.</p>
          <div class="cz-tiles">
            <button v-for="(label, key) in GENRES" :key="key" type="button" class="cz-tile" :style="covers[key] ? { '--img': 'url(' + covers[key] + ')' } : null" :aria-pressed="genres.includes(key)" @click="toggle('genres', key)">
              <img v-if="covers[key]" :src="covers[key]" alt="" loading="lazy" decoding="async" />
              <span>{{ label }}</span>
              <u aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7" /></svg></u>
            </button>
          </div>
          <h3 class="cz-ob-h3">Et le style ?</h3>
          <p class="cz-ob-sub">Shōnen : action et dépassement de soi, surtout pour ados. Shōjo : sentiments et romance, ados. Seinen : plus sombre et mature, adultes. Josei : vie et amours d’adultes. Kodomo : pour les enfants. Isekai : héros projeté dans un autre monde.</p>
          <div class="cz-tiles">
            <button v-for="(label, key) in STYLES" :key="key" type="button" class="cz-tile" :style="covers[key] ? { '--img': 'url(' + covers[key] + ')' } : null" :aria-pressed="genres.includes(key)" @click="toggle('genres', key)">
              <img v-if="covers[key]" :src="covers[key]" alt="" loading="lazy" decoding="async" />
              <span>{{ label }}</span>
              <u aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7" /></svg></u>
            </button>
          </div>
          <div class="cz-next">
            <button type="button" class="cz-btn cz-btn--go" :disabled="!genres.length" @click="step = 2">Continuer</button>
            <button type="button" class="cz-link" @click="skipAll">Passer</button>
            <span class="cz-count">{{ genreCount }}</span>
          </div>
        </template>

        <template v-else-if="step === 2">
          <h2>Quel fan es-tu ?</h2>
          <p class="cz-ob-sub">Choisis ce qui te ressemble, tu peux en prendre plusieurs.</p>
          <div class="cz-opts">
            <button v-for="option in HOW" :key="option.id" type="button" class="cz-opt" :aria-pressed="how.includes(option.id)" @click="toggle('how', option.id)">
              <span class="cz-opt-e" aria-hidden="true">{{ option.emoji }}</span>
              <span>{{ option.title }}<small>{{ option.text }}</small></span>
            </button>
          </div>
          <div class="cz-next">
            <button type="button" class="cz-btn cz-btn--go" @click="step = 3">Continuer</button>
            <button type="button" class="cz-link" @click="step = 3">Passer</button>
          </div>
        </template>

        <template v-else>
          <h2>Et la lecture ?</h2>
          <p class="cz-ob-sub">Plusieurs réponses possibles. On te proposera aussi des mangas et des chapitres dont parler.</p>
          <div class="cz-opts">
            <button v-for="option in READS" :key="option.id" type="button" class="cz-opt" :aria-pressed="reads.includes(option.id)" @click="toggleRead(option.id)">
              <span class="cz-opt-e" aria-hidden="true">{{ option.emoji }}</span>
              <span>{{ option.title }}<small>{{ option.text }}</small></span>
            </button>
          </div>
          <div class="cz-next">
            <button type="button" class="cz-btn cz-btn--go" @click="finish()">Terminer</button>
            <button type="button" class="cz-link" @click="finish()">Passer</button>
          </div>
        </template>
      </template>

      <div v-else class="cz-ready" role="status">
        <div class="cz-ready-dot" aria-hidden="true">✦</div>
        <h2>On prépare ton accueil…</h2>
        <p class="cz-ob-sub">{{ genres.length ? genres.map(key => GENRES[key]).join(" · ") : "Les animés du moment" }}</p>
        <div class="cz-bar" aria-hidden="true"><i></i></div>
      </div>
    </div>
  </div>
</template>
