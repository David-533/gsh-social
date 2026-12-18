<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { createUserWithEmailAndPassword, deleteUser, GoogleAuthProvider, browserLocalPersistence, browserSessionPersistence, getRedirectResult, sendEmailVerification, sendPasswordResetEmail, setPersistence, signInWithEmailAndPassword, signInWithPopup, signInWithRedirect, signOut, updateProfile } from "firebase/auth";
import { DEFAULT_PROFILE_PHOTO, useUserStore } from "../stores/userStore";
import { auth } from "../firebase";
import { ensureUserProfile, profileExists } from "../services/socialService";
import { fetchGenreCovers } from "../services/animeService";
import { safeNext } from "../services/guest";

const props = defineProps({
  mode: {
    type: String,
    required: true,
    validator: value => ["login", "register"].includes(value),
  },
});

const router = useRouter();
const route = useRoute();
const userStore = useUserStore();
const isRegister = computed(() => props.mode === "register");
// Page où revenir après la connexion (ex. le cercle que le visiteur voulait rejoindre).
const nextPath = computed(() => safeNext(route.query.next));
const otherModeLink = computed(() => ({ path: isRegister.value ? "/login" : "/inscription", query: route.query.next ? { next: route.query.next } : {} }));
const registrationComplete = computed(() => !isRegister.value && route.query.registered === "1");
const pageTitle = computed(() => (isRegister.value ? "Ton cercle t'attend." : "Content de te revoir."));
const pageDescription = computed(() => (isRegister.value
  ? "Un cercle par animé ou manga, des spoilers cachés jusqu'à ce que tu touches, zéro pub."
  : "Retrouve tes cercles et ce qui se dit sur tes séries du moment."));

// Mur d'affiches (décor) : les images viennent d'AniList ; sans elles, des dégradés prennent la place.
const covers = ref([]);
const GRADIENTS = ["#6a3df0", "#d6457a", "#1f8aa8", "#a8641f", "#3d5fb4", "#8a2f6c", "#2f7a56", "#b0453d", "#5a3fa0"];
const tiles = computed(() => Array.from({ length: 18 }, (_, index) => ({ image: covers.value.length ? covers.value[index % covers.value.length] : "", color: GRADIENTS[index % GRADIENTS.length] })));
const column = index => [...tiles.value.filter((_, position) => position % 3 === index), ...tiles.value.filter((_, position) => position % 3 === index)];

const pseudo = ref("");
const REMEMBERED_EMAIL_KEY = "sio:remembered-email";
// Pas de préremplissage juste après une inscription : l’adresse mémorisée serait celle d’un autre compte.
const justRegistered = route.query.registered === "1";
if (justRegistered) localStorage.removeItem(REMEMBERED_EMAIL_KEY);
const rememberedEmail = props.mode === "login" && !justRegistered ? (localStorage.getItem(REMEMBERED_EMAIL_KEY) || "") : "";
const email = ref("");
const emailPrefilled = ref(false);
// Le clavier du téléphone insère l’adresse suggérée sans effacer ce qui reste (ex. « @gmail.com »).
// Résultat : deux « @ ». On garde alors seulement la première adresse.
watch(email, value => {
  if (value.split("@").length > 2) email.value = value.split("@").slice(0, 2).join("@");
});
// Décochée après une inscription : le nouveau compte ne doit hériter d’aucun choix précédent.
// Sinon, on reprend le dernier choix fait sur cet appareil (cochée tant qu’on n’y a pas touché).
const REMEMBER_CHOICE_KEY = "sio:remember-me";
const rememberMe = ref(!justRegistered && localStorage.getItem(REMEMBER_CHOICE_KEY) !== "no");
// Enregistré seulement quand la personne touche la case elle-même.
const saveRememberChoice = () => localStorage.setItem(REMEMBER_CHOICE_KEY, rememberMe.value ? "yes" : "no");
// Âge minimum : 15 ans (déclaration à l’inscription, voir la politique de confidentialité).
const ageAccepted = ref(false);
const password = ref("");
const confirmPassword = ref("");
const showPassword = ref(false);
const error = ref("");
const loading = ref(false);
const resetSentTo = ref("");
const resetCooldown = ref(0);
let resetTimer = null;
const resetResent = ref(false);
const passwordScore = computed(() => {
  if (!password.value) return 0;
  return [
    password.value.length >= 8,
    /[A-Z]/.test(password.value) && /[a-z]/.test(password.value),
    /\d/.test(password.value),
    /[^A-Za-z0-9]/.test(password.value),
  ].filter(Boolean).length;
});

// « Rester connecté » : session conservée après fermeture du navigateur, sinon seulement pour l’onglet.
// Seule l’adresse e-mail est mémorisée, jamais le mot de passe.
const applyRememberChoice = async () => {
  await setPersistence(auth, rememberMe.value ? browserLocalPersistence : browserSessionPersistence).catch(() => {});
};

const rememberEmail = () => {
  if (rememberMe.value) localStorage.setItem(REMEMBERED_EMAIL_KEY, email.value.trim().toLowerCase());
  else localStorage.removeItem(REMEMBERED_EMAIL_KEY);
};

const finishLogin = async () => {
  await router.push(nextPath.value);
};

const handleSubmit = async () => {
  if (loading.value) return;
  error.value = "";

  if (isRegister.value) {
    if (!ageAccepted.value) {
      error.value = "Coche la case pour confirmer que tu as 15 ans ou plus.";
      return;
    }
    const normalizedPseudo = pseudo.value.trim();
    const normalizedEmail = email.value.trim().toLowerCase();

    if (!normalizedPseudo || !normalizedEmail || !password.value || !confirmPassword.value) {
      error.value = "Tous les champs sont obligatoires.";
      return;
    }
    if (normalizedPseudo.length < 3) {
      error.value = "Le pseudo doit contenir au moins 3 caractères.";
      return;
    }
    if (password.value.length < 8) {
      error.value = "Choisis un mot de passe d’au moins 8 caractères.";
      return;
    }
    if (password.value !== confirmPassword.value) {
      error.value = "Les deux mots de passe ne correspondent pas.";
      return;
    }
    loading.value = true;
      let credential;
      try {
        localStorage.removeItem(REMEMBERED_EMAIL_KEY);
        credential = await createUserWithEmailAndPassword(auth, normalizedEmail, password.value);
        await updateProfile(credential.user, { displayName: normalizedPseudo });
        const profile = await ensureUserProfile(credential.user, normalizedPseudo);
        userStore.setSession({ ...profile, provider: "password" });
        // L'échec de l'envoi ne doit pas annuler l'inscription : le bandeau permet de le renvoyer.
        await sendEmailVerification(credential.user).catch(() => {});
        await signOut(auth);
        userStore.logout();
      } catch (registrationError) {
        if (credential?.user) await deleteUser(credential.user).catch(() => {});
        loading.value = false;
        error.value = registrationError.code === "auth/email-already-in-use"
          ? "Un compte existe déjà avec cette adresse e-mail."
          : registrationError.code === "auth/operation-not-allowed"
            ? "Active la méthode E-mail/Mot de passe dans Firebase Authentication."
            : registrationError.message?.includes("pseudo")
              ? registrationError.message
              : "Impossible de créer le compte. Vérifie Firebase et réessaie.";
        return;
      }
      await router.replace({ path: "/login", query: { registered: "1", ...(route.query.next ? { next: route.query.next } : {}) } });
      return;
  } else {
    if (!email.value.trim() || !password.value) {
      error.value = "Saisis ton adresse e-mail et ton mot de passe.";
      return;
    }
    loading.value = true;
    try {
      await applyRememberChoice();
      const credential = await signInWithEmailAndPassword(auth, email.value.trim().toLowerCase(), password.value);
      rememberEmail();
      const profile = await ensureUserProfile(credential.user);
      userStore.setSession({ ...profile, provider: credential.user.providerData.some(provider => provider.providerId === "password") ? "password" : "google" });
    } catch (loginError) {
      loading.value = false;
      error.value = loginError.code === "auth/operation-not-allowed"
        ? "Active la méthode E-mail/Mot de passe dans Firebase Authentication."
        : "Identifiants incorrects. Vérifie tes informations ou crée un compte.";
      return;
    }
  }

  await finishLogin();
};

// Réponse volontairement identique que le compte existe ou non, pour ne pas révéler qui est inscrit.
const handleForgotPassword = async () => {
  if (loading.value) return;
  error.value = "";
  const isResend = Boolean(resetSentTo.value);
  resetSentTo.value = "";
  resetResent.value = false;
  const normalizedEmail = email.value.trim().toLowerCase();
  if (!normalizedEmail) {
    error.value = "Écris ton adresse e-mail dans le champ ci-dessus, puis clique à nouveau sur « Mot de passe oublié ».";
    document.getElementById("email")?.focus();
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    error.value = "Cette adresse e-mail n’est pas valide.";
    return;
  }
  loading.value = true;
  try {
    await sendPasswordResetEmail(auth, normalizedEmail);
  } catch (resetError) {
    if (resetError.code === "auth/invalid-email") {
      error.value = "Cette adresse e-mail n’est pas valide.";
      loading.value = false;
      return;
    }
    if (resetError.code === "auth/network-request-failed" || resetError.code === "auth/too-many-requests") {
      error.value = resetError.code === "auth/too-many-requests" ? "Trop de demandes. Réessaie dans quelques minutes." : "Connexion impossible : vérifie ta connexion internet.";
      loading.value = false;
      return;
    }
  }
  loading.value = false;
  resetSentTo.value = normalizedEmail;
  resetResent.value = isResend;
  resetCooldown.value = 30;
  clearInterval(resetTimer);
  resetTimer = setInterval(() => {
    resetCooldown.value -= 1;
    if (resetCooldown.value <= 0) clearInterval(resetTimer);
  }, 1000);
};

const googleError = code => {
  if (["auth/popup-closed-by-user", "auth/cancelled-popup-request", "auth/user-cancelled"].includes(code)) return "";
  if (code === "auth/network-request-failed") return "Connexion impossible : vérifie ta connexion internet.";
  if (code === "auth/unauthorized-domain") return "Ce site n’est pas autorisé pour la connexion Google.";
  if (code === "auth/popup-blocked") return "Ton navigateur a bloqué la fenêtre Google. Autorise-la ou connecte-toi avec ton e-mail.";
  return `Connexion Google impossible sur cet appareil. Utilise ton e-mail, ou ouvre le site dans Chrome ou Safari. (${code || "erreur"})`;
};

const finishGoogleLogin = async user => {
  // Première connexion avec Google : la personne choisit d'abord son pseudo.
  if (!(await profileExists(user.uid))) {
    // La case « 15 ans » déjà cochée à l’inscription n’est pas redemandée.
    await router.push({ path: "/choisir-pseudo", query: { ...(isRegister.value && ageAccepted.value ? { age: "ok" } : {}), ...(route.query.next ? { next: route.query.next } : {}) } });
    return;
  }
  const profile = await ensureUserProfile(user);
  userStore.setSession({ ...profile, provider: "google" });
  await finishLogin();
};

// Sur certains téléphones, la fenêtre Google est bloquée : on bascule alors sur une redirection
// vers Google, et le résultat est repris au retour (voir onMounted).
const connectWithGoogle = async () => {
  if (loading.value) return;
  error.value = "";
  if (isRegister.value && !ageAccepted.value) {
    error.value = "Coche d’abord la case « J’ai 15 ans ou plus » pour continuer avec Google.";
    return;
  }
  const provider = new GoogleAuthProvider();
  await setPersistence(auth, rememberMe.value ? browserLocalPersistence : browserSessionPersistence).catch(() => {});
  try {
    try {
      const result = await signInWithPopup(auth, provider);
      await finishGoogleLogin(result.user);
    } catch (popupError) {
      if (popupError.code !== "auth/popup-blocked" && popupError.code !== "auth/operation-not-supported-in-this-environment") throw popupError;
      await signInWithRedirect(auth, provider);
    }
  } catch (googleLoginError) {
    error.value = googleError(googleLoginError.code);
  }
};

// Petite animation : l’adresse mémorisée s’écrit toute seule, sauf si l’utilisateur tape déjà.
const typeRememberedEmail = () => {
  if (!rememberedEmail) return;
  let index = 0;
  const timer = setInterval(() => {
    if (email.value !== rememberedEmail.slice(0, index)) { clearInterval(timer); return; }
    index += 1;
    email.value = rememberedEmail.slice(0, index);
    if (index >= rememberedEmail.length) {
      clearInterval(timer);
      emailPrefilled.value = true;
      setTimeout(() => { emailPrefilled.value = false; }, 1400);
    }
  }, 75);
};

onMounted(async () => {
  setTimeout(typeRememberedEmail, 350);
  fetchGenreCovers().then(found => { covers.value = Object.values(found || {}).filter(url => typeof url === "string").slice(0, 18); }).catch(() => {});
  try {
    const result = await getRedirectResult(auth);
    if (result?.user) await finishGoogleLogin(result.user);
  } catch (redirectError) {
    error.value = googleError(redirectError.code);
  }
});
</script>

<template>
  <main class="auth-page" :class="{ 'auth-page--register': isRegister }">
    <section class="auth-visual" aria-label="Animecle">
      <div class="aura" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="wall" aria-hidden="true">
        <div v-for="col in 3" :key="col" class="wall-col" :class="`wall-col--${col}`">
          <span v-for="(tile, index) in column(col - 1)" :key="index" class="wall-tile" :style="{ backgroundColor: tile.color, backgroundImage: tile.image ? `url('${tile.image}')` : 'none' }"></span>
        </div>
      </div>
      <RouterLink to="/home" class="brand" aria-label="Animecle, retour à l’accueil">
        <span class="brand-mark">a</span>
        <span>Animecle<span class="brand-dot">.</span></span>
      </RouterLink>

      <div class="visual-copy">
        <span class="visual-kicker">UN CERCLE PAR ANIMÉ · SPOILERS CACHÉS · ZÉRO PUB</span>
        <h1>{{ pageTitle }}</h1>
        <p>{{ pageDescription }}</p>
        <ul class="visual-chips" aria-hidden="true">
          <li>Cercles</li>
          <li>Spoilers cachés</li>
          <li>Sans pub</li>
        </ul>
      </div>
    </section>

    <section class="auth-main">
      <div class="mobile-top">
        <div class="mobile-strip" aria-hidden="true">
          <span v-for="(tile, index) in [...tiles.slice(0, 12), ...tiles.slice(0, 12)]" :key="index" class="strip-tile" :style="{ backgroundColor: tile.color, backgroundImage: tile.image ? `url('${tile.image}')` : 'none' }"></span>
        </div>
        <RouterLink to="/home" class="mobile-brand" aria-label="Animecle, retour à l’accueil"><span class="brand-mark">a</span><span>Animecle<span class="brand-dot">.</span></span></RouterLink>
      </div>
      <div class="auth-content">
        <RouterLink to="/home" class="back-link">← Voir l’appli sans compte</RouterLink>
        <header class="form-heading">
          <p class="eyebrow">{{ isRegister ? "BIENVENUE DANS LE CERCLE" : "HEUREUX DE TE REVOIR" }}</p>
          <h2>{{ isRegister ? "Créer un compte" : "Connexion" }}</h2>
          <p class="form-subtitle">
            {{ isRegister ? "Quelques détails et tu rejoins tes cercles." : "Connecte-toi pour retrouver tes cercles." }}
          </p>
          <p class="test-pill">Version de test · l’application évolue encore</p>
        </header>

        <p v-if="registrationComplete" class="form-message form-message--success" role="status">
          Compte créé. Un e-mail de confirmation t’a été envoyé : clique sur le lien, puis connecte-toi.
        </p>

        <form class="auth-form" @submit.prevent="handleSubmit">
          <div v-if="isRegister" class="field-group">
            <label for="pseudo">Pseudo</label>
            <input
              id="pseudo"
              v-model="pseudo"
              type="text"
              name="nickname"
              placeholder="Ex. alex martin"
              autocomplete="nickname"
              minlength="3"
              maxlength="32"
              required
            />
          </div>

          <div class="field-group">
            <label for="email">Adresse e-mail</label>
            <input
              id="email"
              :class="{ 'is-prefilled': emailPrefilled }"
              v-model="email"
              type="email"
              name="email"
              placeholder="toi@exemple.fr"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              required
            />
          </div>

          <div class="field-group">
            <div class="label-row">
              <label for="password">Mot de passe</label>
              <span v-if="isRegister" class="field-hint">8 caractères minimum</span>
              <button v-else class="forgot-link" type="button" @click="handleForgotPassword">Mot de passe oublié ?</button>
            </div>
            <div class="password-wrap">
              <input
                id="password"
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                name="password"
                :autocomplete="isRegister ? 'new-password' : 'current-password'"
                :minlength="isRegister ? 8 : undefined"
                required
              />
              <button
                class="reveal-button"
                type="button"
                :aria-label="showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'"
                @click="showPassword = !showPassword"
              >
                {{ showPassword ? "Masquer" : "Afficher" }}
              </button>
            </div>
            <div v-if="isRegister" class="strength-meter" :aria-label="`Robustesse : ${passwordScore} sur 4`">
              <span v-for="part in 4" :key="part" :class="{ active: part <= passwordScore }"></span>
            </div>
          </div>

          <div v-if="isRegister" class="field-group">
            <label for="confirm-password">Confirmer le mot de passe</label>
            <input
              id="confirm-password"
              v-model="confirmPassword"
              :type="showPassword ? 'text' : 'password'"
              name="confirm-password"
              autocomplete="new-password"
              required
            />
          </div>

          <label v-if="!isRegister" class="remember-row">
            <input v-model="rememberMe" type="checkbox" name="remember" @change="saveRememberChoice" />
            <span>Rester connecté</span>
          </label>

          <label v-if="isRegister" class="age-row">
            <input v-model="ageAccepted" type="checkbox" name="age" />
            <span>J’ai 15 ans ou plus et j’accepte les <RouterLink to="/conditions" target="_blank">conditions d’utilisation</RouterLink> et la <RouterLink to="/confidentialite" target="_blank">politique de confidentialité</RouterLink>.</span>
          </label>

          <div v-if="resetSentTo" class="form-message form-message--success form-message--notice reset-notice" role="status">
            <strong>{{ resetResent ? "E-mail renvoyé" : "E-mail envoyé" }} à {{ resetSentTo }}</strong>
            <span>Si un compte existe avec cette adresse, ouvre ta boîte mail, clique sur le lien reçu, choisis un nouveau mot de passe, puis reviens te connecter.</span>
            <span>Rien reçu ? Regarde dans les courriers indésirables.</span>
            <span class="reset-resend">
              <button v-if="resetCooldown <= 0" class="forgot-link" type="button" @click="handleForgotPassword">Renvoyer l’e-mail</button>
              <em v-else>Renvoi possible dans {{ resetCooldown }} s</em>
            </span>
          </div>
          <p v-if="error" class="form-message form-message--error" role="alert">{{ error }}</p>
          <button class="submit-button" type="submit" :disabled="loading || (isRegister && !ageAccepted)" :class="{ 'submit-button--locked': isRegister && !ageAccepted }">
            <span>{{ loading ? "Un instant…" : (isRegister ? "Créer mon compte" : "Se connecter") }}</span>
            <span aria-hidden="true">→</span>
          </button>
        </form>

        <div class="separator"><span>ou continuer avec</span></div>
        <button
          class="google-button"
          type="button"
          @click="connectWithGoogle"
        >
          <svg class="google-mark" viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
          <span>Continuer avec Google</span>
        </button>

        <p class="switch-mode">
          {{ isRegister ? "Tu as déjà un compte ?" : "Pas encore de compte ?" }}
          <RouterLink :to="otherModeLink">
            {{ isRegister ? "Se connecter" : "Créer un compte" }}
          </RouterLink>
        </p>
        <p class="legal-note">En continuant, tu confirmes avoir 15 ans ou plus et tu acceptes de garder les échanges respectueux. <RouterLink to="/confidentialite">Confidentialité</RouterLink> · <RouterLink to="/conditions">Conditions</RouterLink> · <RouterLink to="/mentions-legales">Mentions légales</RouterLink></p>
      </div>
    </section>
  </main>
</template>

<style>

:root {
  font-family: 'DM Sans', sans-serif;
  color: #17241f;
  background: #edf1ec;
  font-synthesis: none;
  text-rendering: optimizeLegibility;
}

* { box-sizing: border-box; }
body { margin: 0; min-width: 320px; min-height: 100vh; }
button, input { font: inherit; }
button, a { -webkit-tap-highlight-color: transparent; }

/* Connexion / inscription : toujours sombre et violet, comme l'écran d'ouverture. */
.auth-page {
  --a-bg: #0e0a1f;
  --a-panel: #17122e;
  --a-line: #2b2350;
  --a-text: #f4f2ff;
  --a-muted: #a9a2c9;
  --a-g1: #ff3d81;
  --a-g2: #ff9a3d;
  display: grid;
  grid-template-columns: minmax(0, 0.95fr) minmax(460px, 1.05fr);
  min-height: 100svh;
  color: var(--a-text);
  background: var(--a-bg);
}

/* ---- Côté image : mur d'affiches qui défile doucement ---- */
.auth-visual {
  position: relative;
  isolation: isolate;
  display: flex;
  min-height: 0;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  padding: 28px 32px;
  color: #fff;
  background: radial-gradient(120% 90% at 30% 20%, #2b2350 0%, #0e0a1f 72%);
  animation: panel-arrive .7s ease-out both;
}
.aura { position: absolute; inset: 0; z-index: -3; pointer-events: none; }
.aura i { position: absolute; width: 60%; aspect-ratio: 1; border-radius: 50%; filter: blur(70px); opacity: .45; animation: aura-drift 14s ease-in-out infinite alternate; }
.aura i:nth-child(1) { top: -10%; left: -10%; background: #6a3df0; }
.aura i:nth-child(2) { right: -15%; bottom: 5%; background: #ff3d81; opacity: .3; animation-delay: -5s; }
.aura i:nth-child(3) { bottom: -20%; left: 20%; background: #17c3d9; opacity: .22; animation-delay: -9s; }
.wall { position: absolute; inset: -10% -6% -10% 34%; z-index: -2; display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; transform: rotate(8deg); opacity: .92; }
.wall-col { display: grid; align-content: start; gap: 14px; animation: wall-up 70s linear infinite; }
.wall-col--2 { animation-name: wall-down; animation-duration: 85s; }
.wall-col--3 { animation-duration: 95s; }
.wall-tile { display: block; aspect-ratio: 2 / 3; border-radius: 14px; background-size: cover; background-position: center; box-shadow: 0 10px 26px rgba(0, 0, 0, .35); }
.auth-visual::after { position: absolute; z-index: -1; inset: 0; content: ''; pointer-events: none; background: linear-gradient(90deg, rgba(14, 10, 31, .96) 0%, rgba(14, 10, 31, .78) 42%, rgba(14, 10, 31, .1) 100%), linear-gradient(0deg, rgba(14, 10, 31, .9) 0%, transparent 38%); }

.brand, .mobile-brand { display: inline-flex; align-items: center; gap: 11px; width: fit-content; color: inherit; font-family: 'Space Grotesk', sans-serif; font-size: 18px; font-weight: 700; text-decoration: none; }
.brand-mark { display: grid; width: 36px; height: 36px; place-items: center; border-radius: 10px; color: transparent; background: url("/icon-192.png") center / cover no-repeat; font-size: 0; }
.brand-dot { color: #e77b5d; }
.visual-copy { max-width: 500px; margin: auto 0 0; padding: 46px 0 22px; }
.visual-kicker, .eyebrow { font-size: 11px; font-weight: 700; letter-spacing: 1.5px; }
.visual-kicker { color: #ff9a8a; }
.visual-copy h1 { max-width: 470px; margin: 18px 0 16px; font: 700 56px/1.03 'Space Grotesk', sans-serif; letter-spacing: -.01em; }
.visual-copy p { max-width: 380px; margin: 0; color: rgba(244, 242, 255, .86); font-size: 16px; line-height: 1.65; }
.visual-chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 22px 0 0; padding: 0; list-style: none; }
.visual-chips li { padding: 7px 14px; border: 1px solid rgba(255, 255, 255, .22); border-radius: 99px; background: rgba(255, 255, 255, .08); font-size: 12px; font-weight: 700; backdrop-filter: blur(6px); animation: chip-float 5s ease-in-out infinite; }
.visual-chips li:nth-child(2) { animation-delay: -1.7s; }
.visual-chips li:nth-child(3) { animation-delay: -3.2s; }

/* ---- Côté formulaire ---- */
.auth-main { position: relative; display: grid; min-height: 0; place-items: center; padding: 26px clamp(28px, 6vw, 100px); background: radial-gradient(90% 70% at 85% 0%, rgba(106, 61, 240, .18), transparent 60%), var(--a-bg); }
.auth-content { width: min(100%, 410px); animation: content-arrive .65s .08s ease-out both; }
.back-link { display: inline-block; margin-bottom: 18px; color: var(--a-muted); font-size: 12px; font-weight: 700; text-decoration: none; }
.back-link:hover { color: #fff; }
.form-heading { margin-bottom: 22px; }
.eyebrow { margin: 0 0 12px; color: #ff9a8a; }
.form-heading h2 { margin: 0; color: #fff; font: 700 38px/1.15 'Space Grotesk', sans-serif; letter-spacing: -.01em; }
.form-subtitle { margin: 10px 0 0; color: var(--a-muted); font-size: 14px; line-height: 1.6; }
.auth-form { display: grid; gap: 15px; }
.field-group { display: grid; gap: 8px; }
.field-group label { color: #e7e3ff; font-size: 13px; font-weight: 700; }
.label-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.field-hint { color: #8a84ad; font-size: 11px; }
.forgot-link { padding: 0; border: 0; color: #ff9a8a; background: none; font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; }
.forgot-link:hover { text-decoration: underline; }
.forgot-link:focus-visible, .back-link:focus-visible { outline: 3px solid rgba(255, 61, 129, .45); outline-offset: 3px; border-radius: 4px; }
.form-message--notice { margin: 0 0 14px; }
.reset-notice { display: grid; gap: 4px; padding: 12px 14px; border: 1px solid rgba(23, 195, 217, .35); border-radius: 12px; background: rgba(23, 195, 217, .08); color: #bdf1f8; }
.reset-notice strong { font-size: 12.5px; word-break: break-all; }
.reset-resend { margin-top: 4px; padding-top: 8px; border-top: 1px solid rgba(23, 195, 217, .25); }
.reset-notice em { color: #8fc9d3; font-style: normal; }
.field-group input {
  width: 100%;
  height: 48px;
  padding: 0 15px;
  border: 1px solid var(--a-line);
  border-radius: 14px;
  outline: none;
  color: var(--a-text);
  background: #120d27;
  transition: border-color .18s ease, box-shadow .18s ease, background .18s ease;
}
.field-group input.is-prefilled { animation: prefill-glow 1.4s ease-out; }
@keyframes prefill-glow {
  0% { border-color: var(--a-g1); box-shadow: 0 0 0 0 rgba(255, 61, 129, .45); }
  60% { box-shadow: 0 0 0 7px rgba(255, 61, 129, 0); }
  100% { box-shadow: 0 0 0 0 rgba(255, 61, 129, 0); }
}
.field-group input::placeholder { color: #6f698f; }
.field-group input:focus { border-color: var(--a-g1); background: #161031; box-shadow: 0 0 0 3px rgba(255, 61, 129, .18); }
.password-wrap { position: relative; }
.password-wrap input { padding-right: 88px; }
.reveal-button { position: absolute; top: 50%; right: 12px; padding: 5px; transform: translateY(-50%); border: 0; color: #ff9a8a; background: none; font-size: 11px; font-weight: 700; cursor: pointer; }
.strength-meter { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; }
.strength-meter span { height: 4px; border-radius: 4px; background: var(--a-line); transition: background .2s ease; }
.strength-meter span.active { background: linear-gradient(90deg, var(--a-g1), var(--a-g2)); }
.submit-button { display: flex; height: 52px; align-items: center; justify-content: space-between; margin-top: 3px; padding: 0 22px; border: 0; border-radius: 99px; color: #fff; background: linear-gradient(90deg, var(--a-g1), var(--a-g2)); box-shadow: 0 10px 28px rgba(255, 61, 129, .28); font-size: 14px; font-weight: 700; cursor: pointer; transition: transform .18s ease, box-shadow .18s ease, filter .18s ease; }
.submit-button span:last-child { font-size: 20px; transition: transform .18s ease; }
.submit-button:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 14px 34px rgba(255, 61, 129, .38); }
.submit-button:hover:not(:disabled) span:last-child { transform: translateX(4px); }
.submit-button:disabled { opacity: .65; cursor: wait; }
.form-message { margin: 0; font-size: 12px; line-height: 1.5; }
.form-message--error { color: #ff8d8d; }
.form-message--success { margin: -8px 0 18px; color: #7fe3b3; }
.separator { display: flex; align-items: center; gap: 14px; margin: 18px 0 13px; color: #8a84ad; font-size: 11px; }
.separator::before, .separator::after { height: 1px; flex: 1; background: var(--a-line); content: ''; }
.google-button {
  display: flex;
  width: 100%;
  min-height: 50px;
  align-items: center;
  justify-content: center;
  gap: 11px;
  border: 1px solid transparent;
  border-radius: 99px;
  color: #1f1f1f;
  background: #fff;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  transition: transform .2s ease, box-shadow .2s ease, background .2s ease;
}
.google-button:hover:not(:disabled) { transform: translateY(-1px); background: #f4f2ff; box-shadow: 0 8px 22px rgba(0, 0, 0, .3); }
.google-button:focus-visible { outline: 3px solid rgba(255, 61, 129, .45); outline-offset: 3px; }
.google-button:disabled { opacity: .7; cursor: wait; }
.google-mark { flex: none; }
.remember-row { display: flex; align-items: center; gap: 9px; margin: -2px 0 14px; color: var(--a-muted); font-size: 13px; cursor: pointer; user-select: none; }
.age-row { display: flex; align-items: flex-start; gap: 10px; margin: 2px 0; color: var(--a-muted); font-size: 12.5px; line-height: 1.5; cursor: pointer; }
.age-row input { width: 17px; height: 17px; flex: none; margin: 2px 0 0; accent-color: var(--a-g1); cursor: pointer; }
.age-row a { color: #ff9a8a; font-weight: 700; }
.submit-button--locked:disabled { opacity: .45; cursor: not-allowed; box-shadow: none; }
.remember-row input { width: 17px; height: 17px; margin: 0; accent-color: var(--a-g1); cursor: pointer; }
.switch-mode { margin: 20px 0 0; color: var(--a-muted); text-align: center; font-size: 13px; }
.switch-mode a { margin-left: 4px; color: #ff9a8a; font-weight: 700; text-decoration: none; }
.switch-mode a:hover { text-decoration: underline; }
.legal-note a { color: inherit; text-decoration: underline; }
.test-pill { width: fit-content; margin: 10px 0 0; padding: 4px 11px; border-radius: 10px; color: #ffd77a; background: rgba(255, 196, 72, .12); font-size: 11px; font-weight: 700; }
.legal-note { margin: 22px 0 0; color: #7d77a0; text-align: center; font-size: 10.5px; line-height: 1.5; }
.mobile-top { display: none; }

@keyframes panel-arrive { from { opacity: 0; transform: translateX(-10px); } to { opacity: 1; transform: translateX(0); } }
@keyframes content-arrive { from { opacity: 0; transform: translateY(9px); } to { opacity: 1; transform: translateY(0); } }
@keyframes chip-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
@keyframes aura-drift { from { transform: translate(0, 0) scale(1); } to { transform: translate(8%, 6%) scale(1.15); } }
@keyframes wall-up { from { transform: translateY(0); } to { transform: translateY(-50%); } }
@keyframes wall-down { from { transform: translateY(-50%); } to { transform: translateY(0); } }
@keyframes strip-slide { from { transform: translateX(0); } to { transform: translateX(-50%); } }

@media (max-width: 900px) {
  .auth-page { grid-template-columns: minmax(0, .85fr) minmax(400px, 1.15fr); }
  .auth-visual { padding: 24px; }
  .visual-copy { max-width: 100%; }
  .visual-copy h1 { max-width: 100%; font-size: 36px; }
  .auth-main { padding: 20px 28px; }
}

/* Téléphone : un bandeau d'affiches qui défile en haut, puis le formulaire. */
@media (max-width: 700px) {
  .auth-page { display: block; min-height: 100svh; }
  .auth-visual { display: none; }
  .auth-main { display: block; min-height: 100svh; padding: 0 22px 24px; place-items: stretch; }
  .mobile-top { position: relative; display: block; margin: 0 -22px 18px; padding: 18px 22px 86px; overflow: hidden; }
  .mobile-strip { position: absolute; inset: 0; z-index: 0; display: flex; align-items: center; gap: 8px; width: max-content; padding: 0 4px; animation: strip-slide 60s linear infinite; opacity: .55; }
  .strip-tile { flex: none; width: 82px; aspect-ratio: 2 / 3; border-radius: 10px; background-size: cover; background-position: center; }
  .mobile-top::after { position: absolute; inset: 0; z-index: 1; content: ''; pointer-events: none; background: linear-gradient(180deg, rgba(14, 10, 31, .55) 0%, rgba(14, 10, 31, .1) 35%, var(--a-bg) 100%); }
  .mobile-brand { position: relative; z-index: 2; display: flex; font-size: 17px; text-shadow: 0 2px 12px rgba(0, 0, 0, .6); }
  .mobile-brand .brand-mark { width: 32px; height: 32px; }
  .auth-content { margin: -30px auto 0; position: relative; z-index: 2; }
  .form-heading { margin-bottom: 18px; }
  .form-heading h2 { font-size: 32px; }
  .auth-form { gap: 13px; }
  .field-group input { height: 46px; }
  .separator { margin: 15px 0 11px; }
  .switch-mode { margin-top: 17px; }
  .legal-note { margin-top: 19px; }
}

@media (max-height: 740px) and (min-width: 701px) {
  .auth-visual { padding-block: 20px; }
  .visual-copy { padding: 26px 0 14px; }
  .visual-copy h1 { margin: 14px 0; font-size: 44px; }
  .auth-main { padding-block: 12px; }
  .form-heading { margin-bottom: 15px; }
  .form-heading h2 { font-size: 32px; }
  .form-subtitle { margin-top: 6px; }
  .auth-form { gap: 11px; }
  .field-group input { height: 44px; }
  .separator { margin: 13px 0 9px; }
  .switch-mode { margin-top: 14px; }
  .legal-note { margin-top: 15px; }
  .back-link { margin-bottom: 10px; }
}

@media (prefers-reduced-motion: reduce) {
  .auth-page *, .auth-page *::before, .auth-page *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; }
  .auth-page .field-group input.is-prefilled { animation-duration: 1.4s !important; }
}
</style>
