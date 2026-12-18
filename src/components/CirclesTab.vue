<script setup>
// « Mes cercles » (ceux que j'ai rejoints), « Animés » et « Mangas » (à rejoindre, selon mes goûts).
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { fetchHome, genreLabel, groupSeasons, matchesTaste } from "../services/animeService";
import { circleIdFor, joinCircle, subscribeMyCircles } from "../services/circleService";
import { isForLittleKids, isSeries } from "../utils/releases";
import { askAccount } from "../services/guest";
import { loadPrefs, prefs } from "../services/prefsService";
import { useUserStore } from "../stores/userStore";

const props = defineProps({ mode: { type: String, default: "mine" } });
const emit = defineEmits(["discover"]);
const isDiscover = computed(() => props.mode === "anime" || props.mode === "manga");

const router = useRouter();
const userStore = useUserStore();
const uid = computed(() => userStore.user?.uid || "");
const mine = ref([]);
const mineReady = ref(false);
const mineError = ref("");
const suggestions = ref([]);
const loading = ref(false);
const failure = ref("");
const genre = ref("all");
const joining = ref("");
let stopMine;
let controller;

const joinedIds = computed(() => new Set(mine.value.map(circle => circle.id)));
const shown = computed(() => suggestions.value.filter(item => item.kind === props.mode && !joinedIds.value.has(circleIdFor(item.kind, item.id))
  && (genre.value === "all" || matchesTaste(item, genre.value))));
const chips = computed(() => (prefs.value.genres.length ? prefs.value.genres : ["Action", "Fantasy", "Romance", "Comedy", "Sports", "Mystery"]));

const open = (kind, id, title = "ce cercle") => {
  // Visiteur : le cercle demande un compte.
  if (!uid.value) { askAccount(`Crée ton compte pour rejoindre le cercle « ${title} ».`, `/cercle/${kind}/${id}`); return; }
  router.push({ name: "Cercle", params: { kind, mediaId: id } });
};

const loadSuggestions = async () => {
  if (suggestions.value.length || loading.value) return;
  loading.value = true;
  failure.value = "";
  controller = new AbortController();
  try {
    const home = await fetchHome(prefs.value.genres, controller.signal);
    const seen = new Set();
    const all = [...home.pick, ...home.manga, ...home.week].filter(item => !seen.has(item.kind + item.id) && seen.add(item.kind + item.id));
    // Un seul cercle par série : les saisons suivantes sont remplacées par la première saison.
    const grouped = await groupSeasons(all, controller.signal);
    // Ni séries pour tout-petits, ni films : seulement des séries (et des mangas).
    suggestions.value = grouped.filter(item => item.kind === "manga" ? !isForLittleKids(item) : !isForLittleKids(item) && isSeries(item));
  } catch (error) {
    if (error?.name !== "AbortError") failure.value = error?.rateLimited ? "Trop de demandes pour le moment. Réessaie dans quelques secondes." : "Impossible de charger les séries (hors connexion ?).";
  } finally {
    loading.value = false;
  }
};

const join = async item => {
  if (!uid.value) { askAccount(`Crée ton compte pour rejoindre le cercle « ${item.title.romaji} ».`, `/cercle/${item.kind}/${item.id}`); return; }
  const id = circleIdFor(item.kind, item.id);
  if (joining.value) return;
  joining.value = id;
  try {
    await joinCircle(uid.value, { kind: item.kind, id: item.id, title: item.title.romaji, cover: item.coverImage.large });
  } catch (error) {
    console.error("Join circle error", error);
    mineError.value = error?.code === "permission-denied"
      ? "Impossible de rejoindre : confirme ton adresse e-mail, ou les cercles ne sont pas encore ouverts sur ce site."
      : "Impossible de rejoindre ce cercle pour le moment.";
  } finally {
    joining.value = "";
  }
};

onMounted(() => {
  loadPrefs(uid.value);
  if (!uid.value) mineReady.value = true;
  if (uid.value) stopMine = subscribeMyCircles(uid.value, list => { mine.value = list; mineReady.value = true; }, error => {
    console.error("My circles error", error);
    mineError.value = error?.code === "permission-denied" ? "Les cercles ne sont pas encore ouverts sur ce site." : "Impossible de lire tes cercles.";
    mineReady.value = true;
  });
  if (isDiscover.value) loadSuggestions();
});
watch(() => props.mode, () => { genre.value = "all"; if (isDiscover.value) loadSuggestions(); });
onBeforeUnmount(() => { stopMine?.(); controller?.abort(); });
</script>

<template>
  <section class="cz cz-circles">
    <p v-if="mineError" class="cz-error" role="alert">{{ mineError }}</p>

    <template v-if="mode === 'mine'">
      <div class="cz-sec"><h2>Tes cercles</h2><span v-if="mine.length">{{ mine.length }} cercle{{ mine.length > 1 ? "s" : "" }}</span></div>
      <div v-if="!mineReady" class="cz-grid" aria-busy="true"><div v-for="n in 3" :key="n" class="cz-sk" style="height: 190px"></div></div>
      <div v-else-if="mine.length" class="cz-grid">
        <button v-for="circle in mine" :key="circle.id" type="button" class="cz-card" @click="open(circle.kind, circle.mediaId)">
          <span class="cz-card-img"><img :src="circle.cover" alt="" loading="lazy" decoding="async" /><span class="cz-kind">{{ circle.kind === "manga" ? "Manga" : "Animé" }}</span></span>
          <span class="cz-card-body"><strong>{{ circle.title }}</strong><small>Ouvrir la discussion</small></span>
        </button>
      </div>
      <p v-else-if="!mineError" class="cz-msg">
        Tu n’as encore rejoint aucun cercle. Un cercle, c’est un petit groupe de fans autour d’un animé ou d’un manga.<br />
        <button type="button" class="cz-btn cz-btn--go" @click="emit('discover')">Trouver un cercle</button>
      </p>
    </template>

    <template v-else>
      <div class="cz-sec"><h2>{{ mode === "manga" ? "Mangas à rejoindre" : "Animés à rejoindre" }}</h2><span>un cercle par {{ mode === "manga" ? "manga" : "animé" }}</span></div>
      <div class="cz-chips" role="group" aria-label="Filtrer par genre">
        <button type="button" class="cz-chip" :aria-pressed="genre === 'all'" @click="genre = 'all'">Tout</button>
        <button v-for="item in chips" :key="item" type="button" class="cz-chip" :aria-pressed="genre === item" @click="genre = item">{{ genreLabel(item) }}</button>
      </div>
      <div v-if="loading" class="cz-grid" aria-busy="true"><div v-for="n in 6" :key="n" class="cz-sk" style="height: 210px"></div></div>
      <p v-else-if="failure" class="cz-msg" role="alert">{{ failure }}<br /><button type="button" class="cz-btn cz-btn--go cz-btn--sm" @click="loadSuggestions">Réessayer</button></p>
      <div v-else-if="shown.length" class="cz-grid">
        <div v-for="item in shown" :key="item.kind + item.id" class="cz-card" role="group" :aria-label="item.title.romaji">
          <button type="button" class="cz-card-img" style="border: 0; padding: 0; cursor: pointer" :aria-label="`Voir le cercle ${item.title.romaji}`" @click="open(item.kind, item.id, item.title.romaji)">
            <img :src="item.bannerImage || item.coverImage.large" alt="" loading="lazy" decoding="async" /><span class="cz-kind">{{ item.kind === "manga" ? "Manga" : "Animé" }}</span>
          </button>
          <span class="cz-card-body">
            <strong>{{ item.title.romaji }}</strong>
            <button type="button" class="cz-btn cz-btn--go cz-btn--sm" :disabled="Boolean(joining)" @click="join(item)">{{ joining === circleIdFor(item.kind, item.id) ? "…" : "Rejoindre" }}</button>
          </span>
        </div>
      </div>
      <p v-else class="cz-msg">Rien à proposer pour ce genre pour l’instant.</p>
    </template>
  </section>
</template>
