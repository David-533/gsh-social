<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { createUserWithEmailAndPassword, deleteUser, GoogleAuthProvider, browserLocalPersistence, browserSessionPersistence, getRedirectResult, sendEmailVerification, sendPasswordResetEmail, setPersistence, signInWithEmailAndPassword, signInWithPopup, signInWithRedirect, signOut, updateProfile } from "firebase/auth";
import { DEFAULT_PROFILE_PHOTO, useUserStore } from "../stores/userStore";
import { auth } from "../firebase";
import { ensureUserProfile, profileExists } from "../services/socialService";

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
const registrationComplete = computed(() => !isRegister.value && route.query.registered === "1");
const pageTitle = computed(() => "Bienvenue dans Animecle.");
const pageDescription = computed(() => isRegister.value
  ? "Crée ton espace et partage ce qui compte pour toi."
  : "Les idées, les visages et les nouvelles de ton cercle, au même endroit.");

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
  await router.push("/home");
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
      await router.replace({ path: "/login", query: { registered: "1" } });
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
    await router.push({ path: "/choisir-pseudo", query: isRegister.value && ageAccepted.value ? { age: "ok" } : {} });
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
      <div class="brand" aria-label="Animecle">
        <span class="brand-mark">a</span>
        <span>Animecle<span class="brand-dot">.</span></span>
      </div>

      <div class="social-markers" aria-hidden="true">
        <span class="social-marker social-marker--photos">
          <span class="social-icon social-icon--photos"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5" /><circle cx="9" cy="11" r="2" /><path d="m4 18 5-5 4 4 3-3 4 4" /></svg></span>
          <span>Photos</span>
        </span>
        <span class="social-marker social-marker--community">
          <span class="social-icon social-icon--community"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><circle cx="17.5" cy="9" r="2.5" /><path d="M17 14.2a5 5 0 0 1 4.5 5.3" /></svg></span>
          <span>Communauté</span>
        </span>
        <span class="social-marker social-marker--chat">
          <span class="social-icon social-icon--chat"><svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12h5" /></svg></span>
          <span>Discussions</span>
        </span>
      </div>

      <div class="visual-copy">
        <span class="visual-kicker">UN RÉSEAU CALME · SANS PUB · À TON RYTHME</span>
        <h1>{{ pageTitle }}</h1>
        <p>{{ pageDescription }}</p>
      </div>

      <div class="visual-footer">
        <div class="avatar-stack" aria-hidden="true">
          <span class="avatar avatar--one">L</span>
          <span class="avatar avatar--two">M</span>
          <span class="avatar avatar--three">A</span>
        </div>
        <p>Les échanges commencent ici.</p>
        <span class="visual-index">01 — 03</span>
      </div>
    </section>

    <section class="auth-main">
      <div class="mobile-brand"><span class="brand-mark">a</span><span>Animecle<span class="brand-dot">.</span></span></div>
      <p class="mobile-tagline">Un réseau calme · sans pub · à ton rythme</p>
      <div class="auth-content">
        <header class="form-heading">
          <p class="eyebrow">{{ isRegister ? "BIENVENUE DANS LE CERCLE" : "HEUREUX DE TE REVOIR" }}</p>
          <h2>{{ isRegister ? "Créer un compte" : "Connexion" }}</h2>
          <p class="form-subtitle">
            {{ isRegister ? "Quelques détails et tu peux commencer." : "Connecte-toi pour retrouver ton fil." }}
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
            <span>{{ loading ? "Connexion en cours…" : (isRegister ? "Créer mon compte" : "Se connecter") }}</span>
            <span aria-hidden="true">↗</span>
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
          <RouterLink :to="isRegister ? '/login' : '/inscription'">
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

.auth-page {
  display: grid;
  grid-template-columns: minmax(0, 0.95fr) minmax(460px, 1.05fr);
  min-height: 100svh;
  padding: 0;
  gap: 0;
  background-color: #edf1ec;
  background-image: linear-gradient(rgba(18, 58, 48, .035) 1px, transparent 1px), linear-gradient(90deg, rgba(18, 58, 48, .035) 1px, transparent 1px);
  background-size: 32px 32px;
}

.auth-visual {
  position: relative;
  isolation: isolate;
  display: flex;
  min-height: 0;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  padding: 28px 32px;
  color: #f7f7ef;
  background-color: #143b31;
  background-image: linear-gradient(180deg, rgba(12, 40, 33, .38) 0%, rgba(12, 40, 33, .5) 30%, rgba(12, 40, 33, .88) 62%, rgba(12, 40, 33, .96) 100%), url('../assets/connexion.jpg');
  background-size: cover;
  background-position: 38% center;
  animation: panel-arrive .7s ease-out both;
}

.auth-visual::after {
  position: absolute;
  z-index: -1;
  inset: 0;
  border: 1px solid rgba(255,255,255,.18);
  content: '';
  pointer-events: none;
}

.brand, .mobile-brand {
  display: inline-flex;
  align-items: center;
  gap: 11px;
  width: fit-content;
  color: inherit;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0;
  text-decoration: none;
}

.brand-mark {
  display: grid;
  width: 35px;
  height: 35px;
  place-items: center;
  border-radius: 9px;
  color: transparent;
  background: url("/icon-192.png") center / cover no-repeat;
  font-size: 0;
}

.social-markers { position: absolute; inset: 0; pointer-events: none; }
.social-marker { position: absolute; display: flex; align-items: center; gap: 9px; padding: 9px 13px 9px 9px; border: 1px solid rgba(255,255,255,.55); border-radius: 6px; color: #23332d; background: rgba(255,255,255,.94); box-shadow: 0 10px 32px rgba(8,28,22,.2); font-size: 11px; font-weight: 700; animation: marker-float 5s ease-in-out infinite; }
.social-marker--photos { top: 24%; right: 8%; }
.social-marker--community { top: 16%; left: 7%; animation-delay: -1.7s; }
.social-marker--chat { right: 7%; bottom: 23%; animation-delay: -3.2s; }
.social-icon--photos { background: linear-gradient(145deg, #f0a26b, #e77b5d); }
.social-icon--community { background: linear-gradient(145deg, #3d8a6b, #276b56); }
.social-icon--chat { background: #276b56; }
.social-icon svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.9; }
.social-icon { position: relative; display: grid; width: 29px; height: 29px; flex: 0 0 29px; place-items: center; border-radius: 7px; color: #fff; }

.brand-dot { color: #ed7457; }
.visual-copy { max-width: 490px; margin: auto 0 0; padding: 46px 0 30px; text-shadow: 0 2px 18px rgba(8, 28, 22, .55); }
.visual-kicker, .eyebrow { font-size: 11px; font-weight: 700; letter-spacing: 1.5px; }
.visual-kicker { color: #e2f6b4; }
.visual-copy h1 { max-width: 470px; margin: 20px 0 18px; font: 600 58px/1.03 'Space Grotesk', sans-serif; letter-spacing: 0; }
.visual-copy p { max-width: 360px; margin: 0; color: rgba(247,247,239,.94); font-size: 16px; line-height: 1.7; }
.visual-footer { display: flex; align-items: center; gap: 14px; color: rgba(247,247,239,.82); font-size: 13px; }
.visual-footer p { margin: 0; }
.visual-index { margin-left: auto; color: #c9ef74; font: 600 12px 'Space Grotesk', sans-serif; }
.avatar-stack { display: flex; padding-left: 4px; }
.avatar { display: grid; width: 30px; height: 30px; margin-left: -4px; place-items: center; border: 2px solid #183d33; border-radius: 50%; color: #24352e; font-size: 10px; font-weight: 700; }
.avatar--one { background: #ffc2a8; }
.avatar--two { background: #e6d3ff; }
.avatar--three { background: #c9ef74; }

.auth-main { display: grid; min-height: 0; place-items: center; padding: 26px clamp(28px, 6vw, 100px); }
.auth-content { width: min(100%, 410px); animation: content-arrive .65s .08s ease-out both; }
.form-heading { margin-bottom: 24px; }
.eyebrow { margin: 0 0 12px; color: #588071; }
.form-heading h2 { margin: 0; color: #17241f; font: 600 38px/1.15 'Space Grotesk', sans-serif; letter-spacing: 0; }
.form-subtitle { margin: 10px 0 0; color: #68756e; font-size: 14px; line-height: 1.6; }
.auth-form { display: grid; gap: 15px; }
.field-group { display: grid; gap: 8px; }
.field-group label { color: #263a31; font-size: 13px; font-weight: 700; }
.label-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.field-hint { color: #87918a; font-size: 11px; }
.forgot-link { padding: 0; border: 0; color: #285d49; background: none; font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; }
.forgot-link:hover { text-decoration: underline; }
.forgot-link:focus-visible { outline: 3px solid rgba(54, 91, 67, .4); outline-offset: 3px; border-radius: 3px; }
.form-message--notice { margin: 0 0 14px; }
.reset-notice { display: grid; gap: 4px; padding: 11px 13px; border: 1px solid #bcd8cb; border-radius: 6px; background: #eaf3ee; }
.reset-notice strong { font-size: 12.5px; word-break: break-all; }
.reset-resend { margin-top: 4px; padding-top: 8px; border-top: 1px solid #cfe2d8; }
.reset-notice em { color: #6d7b73; font-style: normal; }
.field-group input {
  width: 100%;
  height: 46px;
  padding: 0 14px;
  border: 1px solid #d5ddd5;
  border-radius: 5px;
  outline: none;
  color: #17241f;
  background: rgba(255,255,255,.68);
  transition: border-color .18s ease, box-shadow .18s ease, background .18s ease;
}
.field-group input.is-prefilled { animation: prefill-glow 1.4s ease-out; }
@keyframes prefill-glow {
  0% { border-color: #4b826d; box-shadow: 0 0 0 0 rgba(75,130,109,.45); background: #eaf3ee; }
  60% { box-shadow: 0 0 0 7px rgba(75,130,109,0); }
  100% { box-shadow: 0 0 0 0 rgba(75,130,109,0); }
}
.field-group input::placeholder { color: #a0aaa2; }
.field-group input:focus { border-color: #4b826d; background: #fff; box-shadow: 0 0 0 3px rgba(75,130,109,.13); }
.password-wrap { position: relative; }
.password-wrap input { padding-right: 88px; }
.reveal-button { position: absolute; top: 50%; right: 12px; padding: 5px; transform: translateY(-50%); border: 0; color: #4b7564; background: none; font-size: 11px; font-weight: 700; cursor: pointer; }
.strength-meter { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; }
.strength-meter span { height: 3px; background: #dbe1db; transition: background .2s ease; }
.strength-meter span.active { background: #b4d85f; }
.submit-button { display: flex; height: 50px; align-items: center; justify-content: space-between; margin-top: 3px; padding: 0 16px; border: 0; border-radius: 5px; color: #f7f7ef; background: #183f33; font-size: 13px; font-weight: 700; cursor: pointer; transition: background .18s ease, transform .18s ease; }
.submit-button span:last-child { color: #c9ef74; font-size: 19px; }
.submit-button:hover:not(:disabled) { transform: translateY(-1px); background: #245846; }
.submit-button:disabled { opacity: .65; cursor: wait; }
.form-message { margin: 0; font-size: 12px; line-height: 1.5; }
.form-message--error { color: #b94335; }
.form-message--success { margin: -8px 0 18px; color: #276b56; }
.separator { display: flex; align-items: center; gap: 14px; margin: 18px 0 13px; color: #89938c; font-size: 11px; }
.separator::before, .separator::after { height: 1px; flex: 1; background: #d9e0d9; content: ''; }
.google-button {
  display: flex;
  width: 100%;
  min-height: 48px;
  align-items: center;
  justify-content: center;
  gap: 11px;
  border: 1px solid #747775;
  border-radius: 5px;
  color: #1f1f1f;
  background: #fff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background .2s ease, border-color .2s ease, box-shadow .2s ease, transform .2s ease;
}
.google-button:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: #a7b9ac;
  background: #f1f5f2;
  box-shadow: 0 0 0 3px rgba(54, 91, 67, .08), 0 5px 15px rgba(30, 55, 39, .08);
}
.google-button:focus-visible { outline: 3px solid rgba(54, 91, 67, .4); outline-offset: 3px; }
.google-button:disabled { opacity: .7; cursor: wait; }
.google-mark { flex: none; }
.remember-row { display: flex; align-items: center; gap: 9px; margin: -2px 0 14px; color: #4f5f56; font-size: 13px; cursor: pointer; user-select: none; }
.age-row { display: flex; align-items: flex-start; gap: 10px; margin: 2px 0 2px; color: #4f5f56; font-size: 12.5px; line-height: 1.5; cursor: pointer; }
.age-row input { width: 17px; height: 17px; flex: none; margin: 2px 0 0; accent-color: #1a3d33; cursor: pointer; }
.age-row a { color: #285d49; font-weight: 700; }
.submit-button--locked:disabled { opacity: .5; cursor: not-allowed; }
.remember-row input { width: 17px; height: 17px; margin: 0; accent-color: #1a3d33; cursor: pointer; }
.switch-mode { margin: 20px 0 0; color: #68756e; text-align: center; font-size: 12px; }
.switch-mode a { margin-left: 4px; color: #285d49; font-weight: 700; text-decoration: none; }
.switch-mode a:hover { text-decoration: underline; }
.legal-note a { color: inherit; text-decoration: underline; }
.test-pill { width: fit-content; margin: 10px 0 0; padding: 4px 10px; border-radius: 10px; color: #7a5a12; background: #fff1c9; font-size: 11px; font-weight: 700; }
.legal-note { margin: 24px 0 0; color: #9aa39c; text-align: center; font-size: 10px; }
.mobile-brand, .mobile-tagline { display: none; }

@keyframes panel-arrive { from { opacity: 0; transform: translateX(-10px); } to { opacity: 1; transform: translateX(0); } }
@keyframes content-arrive { from { opacity: 0; transform: translateY(9px); } to { opacity: 1; transform: translateY(0); } }
@keyframes marker-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }

@media (max-width: 900px) {
  .auth-page { grid-template-columns: minmax(0, .85fr) minmax(400px, 1.15fr); }
  .auth-visual { padding: 24px; }
  .visual-copy { max-width: 100%; }
  .visual-copy h1 { max-width: 100%; font-size: 36px; }
  .auth-main { padding: 20px 28px; }
}

@media (max-width: 700px) {
  .auth-page { display: block; min-height: 100svh; padding: 0; background: #edf1ec; }
  .auth-visual { display: none; }
  .auth-main { display: block; min-height: 100svh; padding: 20px 22px 24px; place-items: stretch; }
  .mobile-brand { display: flex; width: min(100%, 410px); margin: 0 auto 6px; color: #183f33; font-size: 14px; }
  .mobile-brand .brand-mark { width: 30px; height: 30px; font-size: 18px; }
  .mobile-tagline { display: block; width: min(100%, 410px); margin: 0 auto 24px; text-align: left; color: #4f5f56; font-size: 13px; font-weight: 600; line-height: 1.4; }
  .auth-content { margin: 0 auto; }
  .form-heading { margin-bottom: 20px; }
  .form-heading h2 { font-size: 34px; }
  .auth-form { gap: 13px; }
  .field-group input { height: 44px; }
  .separator { margin: 15px 0 11px; }
  .switch-mode { margin-top: 17px; }
  .legal-note { margin-top: 19px; }
}

@media (max-width: 1050px) and (min-width: 701px) {
  .social-marker { padding: 7px; }
  .social-marker > span:last-child { display: none; }
}

@media (max-height: 740px) and (min-width: 701px) {
  .auth-page { padding: 0; }
  .auth-visual { padding-block: 20px; }
  .visual-copy { padding: 28px 0; }
  .visual-copy h1 { margin: 14px 0; font-size: 46px; }
  .auth-main { padding-block: 12px; }
  .form-heading { margin-bottom: 17px; }
  .form-heading h2 { font-size: 34px; }
  .form-subtitle { margin-top: 6px; }
  .auth-form { gap: 11px; }
  .field-group input { height: 42px; }
  .separator { margin: 13px 0 9px; }
  .switch-mode { margin-top: 14px; }
  .legal-note { margin-top: 15px; }
}

@media (max-height: 740px) and (max-width: 700px) {
  .auth-main { padding: 10px 16px 12px; }
  .mobile-brand { margin-bottom: 4px; }
  .mobile-tagline { margin-bottom: 10px; }
  .form-heading { margin-bottom: 10px; }
  .form-heading h2 { font-size: 28px; }
  .form-subtitle { margin-top: 4px; }
  .auth-form { gap: 7px; }
  .field-group, .field-group label { gap: 4px; }
  .field-group input { height: 36px; }
  .submit-button { height: 40px; }
  .separator { margin: 8px 0 6px; }
  .google-button { min-height: 36px; }
  .switch-mode { margin-top: 8px; }
  .legal-note { margin-top: 8px; }
}

@media (prefers-reduced-motion: reduce) {
  .auth-page *, .auth-page *::before, .auth-page *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; }
  .auth-page .field-group input.is-prefilled { animation-duration: 1.4s !important; }
}
</style>