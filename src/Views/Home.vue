<script setup>
// Accueil : les sorties de la semaine, ce qui plaît selon tes goûts, tes cercles.
// Données d'animés et de mangas : AniList (une seule demande, gardée 10 minutes).
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import CountdownText from "../components/CountdownText.vue";
import OnboardingFlow from "../components/OnboardingFlow.vue";
import { fetchHome, genreLabel, matchesTaste, searchMedia, SOURCE_NAME } from "../services/animeService";
import { subscribeMyCircles } from "../services/circleService";
import { askAccount } from "../services/guest";
import { loadPrefs, onboardingOpen, prefs } from "../services/prefsService";
import { useUserStore } from "../stores/userStore";
import { airingHour, countByDay, dayKey, featuredReleases, nextDays, plainSummary } from "../utils/releases";

const router = useRouter();
const route = useRoute();
const userStore = useUserStore();
// Visiteur : il parcourt l'accueil ; rejoindre un cercle demande un compte.
const guest = computed(() => !(userStore.isLoggedIn && userStore.user?.uid));

const TABS = [
  { id: "all", label: "Tout" },
  { id: "anime", label: "Animés" },
  { id: "manga", label: "Mangas" },
];
const tab = ref("all");
const data = ref(null);
const failure = ref("");
const day = ref("");
const filter = ref("all");
const slide = ref(0);
const selected = ref(null);

// Recherche : tape un nom, les résultats remplacent l'accueil le temps de la recherche.
const searchText = ref("");
const results = ref(null);
const searchFailure = ref("");
const searching = computed(() => searchText.value.trim().length > 0);
const tooShort = computed(() => searching.value && searchText.value.trim().length < 2);
const foundAnime = computed(() => (tab.value === "manga" ? [] : results.value?.anime || []));
const foundManga = computed(() => (tab.value === "anime" ? [] : results.value?.manga || []));
const searchLoading = ref(false);
// « Aucun résultat » seulement quand la réponse est arrivée : pendant la frappe on garde les derniers résultats à l'écran.
const nothingFound = computed(() => results.value && !searchLoading.value && !foundAnime.value.length && !foundManga.value.length);
let searchTimer;
let searchRetry = 0;
let searchController;
const runSearch = async () => {
  clearTimeout(searchTimer);
  searchController?.abort();
  searchFailure.value = "";
  const term = searchText.value.trim();
  if (term.length < 2) { results.value = null; searchLoading.value = false; return; }
  const controller = new AbortController();
  searchController = controller;
  searchLoading.value = true;
  try {
    const found = await searchMedia(term, controller.signal);
    if (searchController !== controller) return;
    results.value = found;
    searchRetry = 0;
    searchLoading.value = false;
  } catch (error) {
    if (error?.name === "AbortError" || searchController !== controller) return;
    // AniList limite le nombre de demandes : on réessaie tout seul deux fois, sans effacer ce qui est affiché.
    if (error?.rateLimited && searchRetry < 2) { searchRetry += 1; searchTimer = setTimeout(runSearch, 5000); return; }
    searchRetry = 0;
    searchLoading.value = false;
    results.value = null;
    searchFailure.value = error?.rateLimited ? "Trop de demandes pour le moment. Attends quelques secondes puis réessaie." : "Impossible de chercher pour l’instant. Vérifie ta connexion puis réessaie.";
  }
};
const onSearchInput = () => {
  clearTimeout(searchTimer);
  searchFailure.value = "";
  if (searchText.value.trim().length < 2) { searchController?.abort(); results.value = null; searchLoading.value = false; return; }
  searchRetry = 0;
  searchLoading.value = true;
  searchTimer = setTimeout(runSearch, 400);
};
const clearSearch = () => { searchText.value = ""; clearTimeout(searchTimer); searchController?.abort(); results.value = null; searchLoading.value = false; searchFailure.value = ""; };
// La recherche de la barre du haut arrive par l'adresse (?q=…).
watch(() => route.query.q, q => {
  const text = String(q || "");
  if (text === searchText.value.trim()) return;
  if (text) { searchText.value = text; onSearchInput(); } else clearSearch();
}, { immediate: true });
// Les préférences sont lues tout de suite : les questions s’affichent dès le premier rendu, sans que le menu apparaisse.
loadPrefs(userStore.user?.uid); // sans compte : goûts gardés sur l'appareil
const showQuestions = ref(!prefs.value.done);
watch(showQuestions, open => { onboardingOpen.value = open; }, { immediate: true });
const myCircles = ref([]);
let controller;
let slideTimer;
let stopCircles;

const days = computed(() => nextDays(7));
const counts = computed(() => (data.value ? countByDay(data.value.week) : {}));
const hero = computed(() => {
  const week = data.value?.week || [];
  return featuredReleases(week, 8);
});
// Fond net (aucun flou) : un dégradé à la couleur dominante de l'affiche, donnée par AniList.
const slideTint = item => (/^#[0-9a-f]{6}$/i.test(item.coverImage?.color || "") ? item.coverImage.color : "#6a3df0");
const dayList = computed(() => (data.value?.week || []).filter(item => dayKey(item.nextAiringEpisode.airingAt * 1000) === day.value));
const byGenre = list => (filter.value === "all" ? list : list.filter(item => matchesTaste(item, filter.value)));
const picks = computed(() => byGenre(data.value?.pick || []));
const classics = computed(() => byGenre(data.value?.classics || []));
const mangas = computed(() => byGenre(data.value?.manga || []));
const hasTastes = computed(() => prefs.value.genres.length > 0);
const showAnime = computed(() => tab.value === "all" || tab.value === "anime");
const showManga = computed(() => tab.value === "all" || tab.value === "manga");
const failureText = computed(() => (failure.value === "rate"
  ? "Trop de demandes pour le moment. Attends quelques secondes puis réessaie."
  : "Impossible de charger les sorties (hors connexion ?)."));

const pickDay = () => {
  const first = data.value?.week[0];
  day.value = first && days.value.some(item => item.key === dayKey(first.nextAiringEpisode.airingAt * 1000))
    ? dayKey(first.nextAiringEpisode.airingAt * 1000)
    : days.value[0].key;
};

const load = async () => {
  controller?.abort();
  controller = new AbortController();
  failure.value = "";
  data.value = null;
  try {
    data.value = await fetchHome(prefs.value.genres, controller.signal);
    slide.value = 0;
    pickDay();
  } catch (error) {
    if (error?.name === "AbortError") return;
    failure.value = error?.rateLimited ? "rate" : "offline";
  }
};

// Le bandeau change tout seul, sauf si la personne demande moins d'animations ou si l'onglet est caché.
const startSlides = () => {
  clearInterval(slideTimer);
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  slideTimer = setInterval(() => {
    if (document.hidden || hero.value.length < 2) return;
    slide.value = (slide.value + 1) % hero.value.length;
  }, 6000);
};
const goSlide = index => { slide.value = index; startSlides(); };

const openCircle = item => {
  selected.value = null;
  if (guest.value) {
    askAccount(`Crée ton compte pour rejoindre le cercle « ${item.title.romaji} ».`, `/cercle/${item.kind === "manga" ? "manga" : "anime"}/${item.id}`);
    return;
  }
  router.push({ name: "Cercle", params: { kind: item.kind, mediaId: item.id } });
};
const openMyCircle = circle => router.push({ name: "Cercle", params: { kind: circle.kind, mediaId: circle.mediaId } });
const goCommunity = () => {
  if (guest.value) askAccount("Crée ton compte pour trouver et rejoindre des cercles.", "/communaute");
  else router.push("/communaute");
};
const onQuestionsDone = () => { showQuestions.value = false; filter.value = "all"; load(); };
const onKey = event => { if (event.key === "Escape") selected.value = null; };
const summary = item => plainSummary(item.description) || "Pas de résumé disponible.";
const meta = item => item.kind === "manga"
  ? [item.chapters && `${item.chapters} chap.`, item.volumes && `${item.volumes} tomes`].filter(Boolean)
  : [item.episodes && `${item.episodes} ép.`].filter(Boolean);
const mainGenre = item => genreLabel(item.genres?.find(genre => prefs.value.genres.includes(genre)) || item.genres?.[0] || "");

onMounted(() => {
  const uid = userStore.user?.uid;
  load();
  startSlides();
  document.addEventListener("keydown", onKey);
  if (uid) stopCircles = subscribeMyCircles(uid, list => { myCircles.value = list; }, () => { myCircles.value = []; });
});
onBeforeUnmount(() => {
  clearTimeout(searchTimer);
  searchController?.abort();
  onboardingOpen.value = false;
  controller?.abort();
  clearInterval(slideTimer);
  stopCircles?.();
  document.removeEventListener("keydown", onKey);
});
watch(tab, () => { filter.value = "all"; });
</script>

<template>
  <main class="social-page cz cz-home">
    <div class="cz-aura" aria-hidden="true"><i></i><i></i><i></i></div>

    <header class="cz-title">
      <div>
        <p>TON ACCUEIL</p>
        <h1>Ce qui sort, et ceux qui en parlent</h1>
      </div>
      <button v-if="prefs.done" type="button" class="cz-btn cz-btn--sm" @click="showQuestions = true">Mes goûts</button>
    </header>

    <div class="cz-tabs" role="group" aria-label="Choisir ce qu'on affiche">
      <button v-for="item in TABS" :key="item.id" type="button" :aria-pressed="tab === item.id" @click="tab = item.id">{{ item.label }}</button>
    </div>

    <form class="cz-search home-search" role="search" @submit.prevent="runSearch">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg>
      <input v-model="searchText" type="search" enterkeyhint="search" autocomplete="off" maxlength="60" placeholder="Chercher un animé ou un manga, en français aussi…" aria-label="Chercher un animé ou un manga" @input="onSearchInput" @keydown.esc.stop="clearSearch" />
      <button v-if="searching" type="button" class="cz-search-x" aria-label="Effacer la recherche" @click="clearSearch"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
    </form>

    <section v-if="searching" class="cz-found-wrap" aria-live="polite">
      <p v-if="tooShort" class="cz-msg">Tape au moins 2 lettres.</p>
      <div v-else-if="searchFailure" class="cz-msg" role="alert">
        {{ searchFailure }}<br />
        <button type="button" class="cz-btn cz-btn--go cz-btn--sm" @click="runSearch">Réessayer</button>
      </div>
      <div v-else-if="!results" class="cz-found" aria-busy="true" aria-label="Recherche en cours">
        <div v-for="n in 6" :key="n" class="cz-sk" style="aspect-ratio: 3 / 4.3; border-radius: 22px"></div>
      </div>
      <p v-else-if="nothingFound" class="cz-msg">Aucun résultat pour « {{ searchText.trim() }} ». Essaie un autre nom, ou l’écriture japonaise (par exemple « Shingeki no Kyojin »).</p>
      <template v-else>
        <div :class="{ 'cz-found-stale': searchLoading }">
        <template v-if="foundAnime.length">
          <div class="cz-sec"><h2>Animés</h2><span>{{ foundAnime.length }} résultat{{ foundAnime.length > 1 ? "s" : "" }}</span></div>
          <div class="cz-found">
            <button v-for="item in foundAnime" :key="'a' + item.id" type="button" class="cz-rec" @click="selected = item">
              <img :src="item.coverImage.large" :alt="item.title.romaji" width="168" height="240" loading="lazy" decoding="async" />
              <span v-if="item.averageScore" class="cz-score">★ {{ item.averageScore / 10 }}</span>
              <span class="cz-rec-c"><b>{{ item.title.romaji }}</b><small>{{ mainGenre(item) }}</small></span>
            </button>
          </div>
        </template>
        <template v-if="foundManga.length">
          <div class="cz-sec"><h2>Mangas</h2><span>{{ foundManga.length }} résultat{{ foundManga.length > 1 ? "s" : "" }}</span></div>
          <div class="cz-found">
            <button v-for="item in foundManga" :key="'m' + item.id" type="button" class="cz-rec" @click="selected = item">
              <img :src="item.coverImage.large" :alt="item.title.romaji" width="168" height="240" loading="lazy" decoding="async" />
              <span v-if="item.averageScore" class="cz-score">★ {{ item.averageScore / 10 }}</span>
              <span class="cz-rec-c"><b>{{ item.title.romaji }}</b><small>{{ mainGenre(item) }}</small></span>
            </button>
          </div>
        </template>
        </div>
      </template>
    </section>

    <div v-show="!searching">
      <div v-if="failure" class="cz-msg" role="alert" style="margin-top: 14px">
        {{ failureText }}<br />
        <button type="button" class="cz-btn cz-btn--go cz-btn--sm" @click="load">Réessayer</button>
      </div>

      <div v-else-if="!data" aria-busy="true" aria-label="Chargement">
        <div class="cz-sk" style="height: 320px; margin-top: 12px; border-radius: 28px"></div>
        <div class="cz-sk" style="height: 26px; width: 40%; margin: 24px 0 12px"></div>
        <div class="cz-sk" style="height: 80px"></div>
      </div>

      <template v-else>
        <section v-if="showAnime && hero.length" class="cz-hero" aria-label="Prochains épisodes">
          <div v-for="(item, index) in hero" :key="item.id" class="cz-slide" :class="{ 'cz-slide--on': index === slide }" :style="{ '--tint': slideTint(item) }" :aria-hidden="index !== slide">
            <img class="cz-slide-poster" :src="item.coverImage.extraLarge || item.coverImage.large" :alt="item.title.romaji" loading="eager" decoding="async" />
            <div class="cz-slide-in">
              <span class="cz-badge"><i></i>Prochain épisode</span>
              <h2>{{ item.title.romaji }}</h2>
              <p>Épisode {{ item.nextAiringEpisode.episode }} dans <CountdownText :at="item.nextAiringEpisode.airingAt" /></p>
              <div class="cz-cta">
                <button type="button" class="cz-btn cz-btn--go" :tabindex="index === slide ? 0 : -1" @click="openCircle(item)">En parler</button>
                <button type="button" class="cz-btn" :tabindex="index === slide ? 0 : -1" @click="selected = item">Voir la fiche</button>
              </div>
            </div>
          </div>
          <div class="cz-dots">
            <button v-for="(item, index) in hero" :key="item.id" type="button" :aria-current="index === slide" :aria-label="`Série ${index + 1}`" @click="goSlide(index)"></button>
          </div>
        </section>

        <section aria-labelledby="mes-cercles">
          <div class="cz-sec"><h2 id="mes-cercles">Tes cercles</h2><button type="button" class="cz-link" @click="goCommunity">{{ myCircles.length ? "Tout voir" : "Trouver un cercle" }}</button></div>
          <div class="cz-stories">
            <button v-for="circle in myCircles" :key="circle.id" type="button" class="cz-story" @click="openMyCircle(circle)">
              <span class="cz-ring"><i :style="{ backgroundImage: `url('${circle.cover}')` }"></i></span>
              <span>{{ circle.title }}</span>
            </button>
            <button type="button" class="cz-story" @click="goCommunity">
              <span class="cz-ring cz-ring--add"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></span>
              <span>Rejoindre</span>
            </button>
          </div>
        </section>

        <template v-if="showAnime">
          <div class="cz-sec"><h2>Cette semaine</h2><span>{{ data.week.length }} sorties</span></div>
          <div class="cz-days" role="group" aria-label="Choisir un jour">
            <button v-for="item in days" :key="item.key" type="button" class="cz-day" :aria-pressed="day === item.key" @click="day = item.key">
              <span>{{ item.index === 0 ? "Auj." : item.weekday }}</span><b>{{ item.number }}</b><em>{{ counts[item.key] || 0 }}</em>
            </button>
          </div>
          <div v-if="dayList.length" class="cz-tl">
            <button v-for="item in dayList" :key="item.id" type="button" class="cz-ep" @click="selected = item">
              <img :src="item.coverImage.large" alt="" width="46" height="62" loading="lazy" decoding="async" />
              <span class="cz-ep-t"><strong>{{ item.title.romaji }}</strong><small>Épisode {{ item.nextAiringEpisode.episode }}</small></span>
              <span class="cz-hour">{{ airingHour(item.nextAiringEpisode.airingAt) }}</span>
            </button>
          </div>
          <p v-else class="cz-msg">Aucune sortie ce jour-là. Essaie un autre jour.</p>
        </template>

        <div class="cz-sec"><h2>{{ hasTastes ? "Pour toi" : "Populaires" }}</h2><span>{{ hasTastes ? "selon tes goûts" : "" }}</span></div>
        <div class="cz-chips" role="group" aria-label="Filtrer par genre">
          <button type="button" class="cz-chip" :aria-pressed="filter === 'all'" @click="filter = 'all'">Tout</button>
          <button v-for="genre in prefs.genres" :key="genre" type="button" class="cz-chip" :aria-pressed="filter === genre" @click="filter = genre">{{ genreLabel(genre) }}</button>
          <button type="button" class="cz-chip" @click="showQuestions = true">＋ Genres</button>
        </div>

        <template v-if="showAnime">
          <div v-if="picks.length" class="cz-posters">
            <button v-for="item in picks" :key="item.id" type="button" class="cz-rec" @click="selected = item">
              <img :src="item.coverImage.large" :alt="item.title.romaji" width="168" height="240" loading="lazy" decoding="async" />
              <span v-if="item.averageScore" class="cz-score">★ {{ item.averageScore / 10 }}</span>
              <span class="cz-rec-c"><b>{{ item.title.romaji }}</b><small>{{ mainGenre(item) }}</small></span>
            </button>
          </div>
          <p v-else class="cz-msg">Rien en cours pour ce genre.</p>
        </template>

        <template v-if="showManga">
          <div class="cz-sec"><h2>Mangas du moment</h2><span>parles-en chapitre par chapitre</span></div>
          <div v-if="mangas.length" class="cz-posters">
            <button v-for="item in mangas" :key="item.id" type="button" class="cz-rec" @click="selected = item">
              <img :src="item.coverImage.large" :alt="item.title.romaji" width="168" height="240" loading="lazy" decoding="async" />
              <span v-if="item.averageScore" class="cz-score">★ {{ item.averageScore / 10 }}</span>
              <span class="cz-rec-c"><b>{{ item.title.romaji }}</b><small>{{ mainGenre(item) }}</small></span>
            </button>
          </div>
          <p v-else class="cz-msg">Aucun manga pour ce genre.</p>
        </template>

        <template v-if="showAnime">
          <div class="cz-sec"><h2>Les classiques à (re)voir</h2><span>terminés, les mieux notés</span></div>
          <div v-if="classics.length" class="cz-posters">
            <button v-for="item in classics" :key="item.id" type="button" class="cz-rec" @click="selected = item">
              <img :src="item.coverImage.large" :alt="item.title.romaji" width="168" height="240" loading="lazy" decoding="async" />
              <span v-if="item.averageScore" class="cz-score">★ {{ item.averageScore / 10 }}</span>
              <span class="cz-rec-c"><b>{{ item.title.romaji }}</b><small>{{ mainGenre(item) }}</small></span>
            </button>
          </div>
          <p v-else class="cz-msg">Aucun classique pour ce genre.</p>
        </template>

        <p class="cz-credit">Fiches, sorties et images : {{ SOURCE_NAME }}.</p>
      </template>

    </div>

    <div v-if="selected" class="cz cz-sheet" role="dialog" aria-modal="true" :aria-label="selected.title.romaji" @click.self="selected = null">
      <div class="cz-sheet-card">
        <button type="button" class="cz-x" aria-label="Fermer" @click="selected = null"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
        <div class="cz-sheet-cover"><img :src="selected.bannerImage || selected.coverImage.large" alt="" /></div>
        <div class="cz-sheet-body">
          <h2>{{ selected.title.romaji }}</h2>
          <div class="cz-tags">
            <span v-for="genre in (selected.genres || []).slice(0, 4)" :key="genre" class="cz-tag">{{ genreLabel(genre) }}</span>
            <span v-if="selected.averageScore" class="cz-tag">★ {{ selected.averageScore / 10 }}/10</span>
            <span v-for="text in meta(selected)" :key="text" class="cz-tag">{{ text }}</span>
            <span class="cz-tag">{{ selected.kind === "manga" ? "Manga" : "Animé" }}</span>
          </div>
          <p>{{ summary(selected) }}</p>
          <button type="button" class="cz-btn cz-btn--go" @click="openCircle(selected)">{{ guest ? "Rejoindre le cercle" : "Ouvrir le cercle" }}</button>
        </div>
      </div>
    </div>

    <OnboardingFlow v-if="showQuestions" @done="onQuestionsDone" />
  </main>
</template>

<style scoped>
@media (min-width: 761px) { .home-search { display: none; } }
.cz-home { width: min(100%, 1100px); margin: 0 auto; padding-bottom: 40px; }
.cz-credit { margin: 8px 2px 0; color: var(--cz-muted); font-size: 11.5px; }
.cz-link { color: var(--cz-muted); font-size: 12px; font-weight: 700; text-decoration: underline; background: none; border: 0; cursor: pointer; }
</style>
