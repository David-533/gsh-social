<script setup>
import { onMounted, ref } from "vue";
import { signOut } from "firebase/auth";
import { useRouter } from "vue-router";
import { auth } from "../firebase";
import { DEFAULT_PROFILE_PHOTO, useUserStore } from "../stores/userStore";
import { ensureUserProfile, updateUserProfile, uploadProfilePhoto } from "../services/socialService";

// Première connexion avec Google : la personne choisit son pseudo (et peut changer sa photo) avant d'entrer dans l'appli.
const router = useRouter();
const userStore = useUserStore();
const pseudo = ref("");
const photo = ref(DEFAULT_PROFILE_PHOTO);
const newPhoto = ref("");
const error = ref("");
const busy = ref(false);

onMounted(() => {
  const user = auth.currentUser;
  pseudo.value = String(user?.displayName || "").trim().slice(0, 32);
  photo.value = user?.photoURL || DEFAULT_PROFILE_PHOTO;
});

const pickPhoto = event => {
  const file = event.target.files?.[0];
  if (!file) return;
  error.value = "";
  if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
    error.value = "Choisis une image de 5 Mo maximum.";
    event.target.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = () => { newPhoto.value = String(reader.result); photo.value = newPhoto.value; };
  reader.readAsDataURL(file);
};

const submit = async () => {
  const user = auth.currentUser;
  const chosen = pseudo.value.trim();
  if (busy.value || !user) return;
  if (chosen.length < 3) { error.value = "Le pseudo doit contenir au moins 3 caractères."; return; }
  busy.value = true;
  error.value = "";
  try {
    let profile = await ensureUserProfile(user, chosen);
    if (newPhoto.value) {
      const compressed = await uploadProfilePhoto(user.uid, newPhoto.value);
      await updateUserProfile(user.uid, { photo: compressed });
      profile = { ...profile, photo: compressed };
    }
    userStore.setSession({ ...profile, provider: "google" });
    await router.push("/home");
  } catch (submitError) {
    error.value = submitError.message === "image-too-large"
      ? "Cette image est trop détaillée. Choisis une autre photo."
      : submitError.message?.includes("pseudo") ? submitError.message : "Impossible de créer ton profil. Réessaie.";
  } finally {
    busy.value = false;
  }
};

const cancel = async () => {
  await signOut(auth).catch(() => {});
  await router.push("/login");
};
</script>

<template>
  <main class="choose-page">
    <form class="choose-card" @submit.prevent="submit">
      <p class="choose-eyebrow">BIENVENUE DANS LE CERCLE</p>
      <h1>Choisis ton pseudo</h1>
      <p class="choose-text">C’est le nom que les autres membres verront. Tu pourras le modifier plus tard dans ton profil.</p>

      <div class="choose-avatar">
        <img :src="photo" alt="Ta photo de profil" referrerpolicy="no-referrer" />
        <div>
          <label class="choose-photo" for="choose-photo">Changer la photo</label>
          <input id="choose-photo" type="file" accept="image/png,image/jpeg,image/webp" @change="pickPhoto" />
          <p>Facultatif · tu pourras la changer plus tard.</p>
        </div>
      </div>

      <label class="choose-field" for="choose-pseudo">
        <span>Pseudo</span>
        <input id="choose-pseudo" v-model="pseudo" type="text" minlength="3" maxlength="32" autocomplete="nickname" placeholder="Ex. alex martin" required />
      </label>

      <p v-if="error" class="choose-error" role="alert">{{ error }}</p>
      <button class="choose-submit" type="submit" :disabled="busy">{{ busy ? "Création…" : "Continuer" }}</button>
      <button class="choose-cancel" type="button" :disabled="busy" @click="cancel">Annuler</button>
    </form>
  </main>
</template>

<style scoped>
.choose-page { display: grid; min-height: 100svh; place-items: center; padding: 24px 16px; color: #23332d; background: #f3f6f1; font-family: 'DM Sans', sans-serif; }
.choose-card { display: grid; width: min(100%, 420px); gap: 14px; padding: 28px 24px; border: 1px solid #dfe6dc; border-radius: 10px; background: #fff; box-shadow: 0 10px 30px rgba(0,0,0,.06); }
.choose-eyebrow { margin: 0; color: #4f7a5a; font-size: 11px; font-weight: 700; letter-spacing: .04em; }
h1 { margin: 0; color: #19382f; font: 600 24px 'Space Grotesk', sans-serif; }
.choose-text { margin: 0; color: #66756c; font-size: 14px; line-height: 1.55; }
.choose-avatar { display: flex; align-items: center; gap: 14px; }
.choose-avatar img { width: 64px; height: 64px; flex: none; border-radius: 50%; object-fit: cover; background: #e6efe0; }
.choose-avatar p { margin: 4px 0 0; color: #849087; font-size: 12px; }
.choose-avatar input[type="file"] { display: none; }
.choose-photo { display: inline-block; padding: 8px 12px; border: 1px solid #dfe6dc; border-radius: 6px; color: #405c47; background: #f8faf7; font-size: 13px; font-weight: 700; cursor: pointer; }
.choose-field { display: grid; gap: 6px; color: #405c47; font-size: 13px; font-weight: 700; }
.choose-field input { height: 46px; padding: 0 14px; border: 1px solid #d5ddd5; border-radius: 5px; color: #17241f; background: #fff; font: 15px 'DM Sans', sans-serif; outline: none; }
.choose-field input:focus { border-color: #4b826d; box-shadow: 0 0 0 3px rgba(75,130,109,.13); }
.choose-error { margin: 0; padding: 10px 12px; border-radius: 6px; color: #8a3a2e; background: #fde7e2; font-size: 13px; }
.choose-submit { padding: 13px; border: 0; border-radius: 6px; color: #19382f; background: #c9ef74; font: 700 15px 'DM Sans', sans-serif; cursor: pointer; }
.choose-submit:disabled, .choose-cancel:disabled { opacity: .6; cursor: wait; }
.choose-cancel { padding: 6px; border: 0; color: #66756c; background: none; font: 600 13px 'DM Sans', sans-serif; text-decoration: underline; cursor: pointer; }
</style>

<style>
html[data-theme="dark"] .choose-page { color: #e7eee8; background: #121916; }
html[data-theme="dark"] .choose-card { border-color: #34423a; background: #1b2420; box-shadow: none; }
html[data-theme="dark"] .choose-card h1 { color: #e7eee8; }
html[data-theme="dark"] .choose-text, html[data-theme="dark"] .choose-avatar p, html[data-theme="dark"] .choose-cancel { color: #a4b0a7; }
html[data-theme="dark"] .choose-eyebrow { color: #a9d98a; }
html[data-theme="dark"] .choose-field { color: #b6c3b9; }
html[data-theme="dark"] .choose-field input { border-color: #34423a; color: #e7eee8; background: #222d27; }
html[data-theme="dark"] .choose-photo { border-color: #34423a; color: #e1ece3; background: #2f4237; }
html[data-theme="dark"] .choose-error { color: #f3b7ab; background: #4a2824; }
</style>
