<script setup>
// Accueil : les sorties de la semaine, ce qui plaît selon tes goûts, tes cercles et les actus.
// Données d'animés et de mangas : AniList (une seule demande, gardée 10 minutes).
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import CountdownText from "../components/CountdownText.vue";
import NewsStream from "../components/NewsStream.vue";
import OnboardingFlow from "../components/OnboardingFlow.vue";
import { fetchHome, genreLabel, matchesTaste, SOURCE_NAME } from "../services/animeService";
import { subscribeMyCircles } from "../services/circleService";
import { loadPrefs, onboardingOpen, prefs } from "../services/prefsService";
import { useUserStore } from "../stores/userStore";
import { entertainmentThemes, newsThemes } from "../utils/newsConfig";
import { airingHour, countByDay, dayKey, nextDays, plainSummary } from "../utils/releases";

const router = useRouter();
const userStore = useUserStore();

const TABS = [
  { id: "all", label: "Tout" },
  { id: "anime", label: "Animés" },
  { id: "manga", label: "Mangas" },
  { id: "news", label: "Actus" },
];
const tab = ref("all");
const data = ref(null);
const failure = ref("");
const day = ref("");
const filter = ref("all");
const slide = ref(0);
const selected = ref(null);
// Les préférences sont lues tout de suite : les questions s’affichent dès le premier rendu, sans que le menu apparaisse.
loadPrefs(userStore.user?.uid);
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
  const withBanner = week.filter(item => item.bannerImage).slice(0, 5);
  return withBanner.length ? withBanner : week.slice(0, 3);
});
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
  router.push({ name: "Cercle", params: { kind: item.kind, mediaId: item.id } });
};
const openMyCircle = circle => router.push({ name: "Cercle", params: { kind: circle.kind, mediaId: circle.mediaId } });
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

    <template v-if="tab === 'news'">
      <div class="cz-sec"><h2>Actualité</h2><span>Pour toi</span></div>
      <NewsStream :themes="newsThemes" />
      <div class="cz-sec"><h2>Divertissement</h2><span>Pour toi</span></div>
      <NewsStream :themes="entertainmentThemes" />
    </template>

    <template v-else>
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
          <div v-for="(item, index) in hero" :key="item.id" class="cz-slide" :class="{ 'cz-slide--on': index === slide }" :aria-hidden="index !== slide">
            <img :src="item.bannerImage || item.coverImage.large" alt="" :loading="index ? 'lazy' : 'eager'" decoding="async" />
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
          <div class="cz-sec"><h2 id="mes-cercles">Tes cercles</h2><RouterLink to="/communaute" class="cz-link">{{ myCircles.length ? "Tout voir" : "Trouver un cercle" }}</RouterLink></div>
          <div class="cz-stories">
            <button v-for="circle in myCircles" :key="circle.id" type="button" class="cz-story" @click="openMyCircle(circle)">
              <span class="cz-ring"><i :style="{ backgroundImage: `url('${circle.cover}')` }"></i></span>
              <span>{{ circle.title }}</span>
            </button>
            <button type="button" class="cz-story" @click="router.push('/communaute')">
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
    </template>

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
          <button type="button" class="cz-btn cz-btn--go" @click="openCircle(selected)">Ouvrir le cercle</button>
        </div>
      </div>
    </div>

    <OnboardingFlow v-if="showQuestions" @done="onQuestionsDone" />
  </main>
</template>

<style scoped>
.cz-home { width: min(100%, 1100px); margin: 0 auto; padding-bottom: 40px; }
.cz-credit { margin: 8px 2px 0; color: var(--cz-muted); font-size: 11.5px; }
.cz-link { color: var(--cz-muted); font-size: 12px; font-weight: 700; text-decoration: underline; background: none; border: 0; cursor: pointer; }
</style>
