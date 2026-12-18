<script setup>
// Ta photo, en haut à droite : une petite carte avec « Accéder à mon espace » et « Se déconnecter ».
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import { useUserStore } from "../stores/userStore";

defineProps({ name: { type: String, default: "" }, photo: { type: String, default: "" }, badge: { type: Number, default: 0 } });

const router = useRouter();
const route = useRoute();
const userStore = useUserStore();
const open = ref(false);
const root = ref(null);
const failed = ref(false);

const close = () => { open.value = false; };
const onDocument = event => { if (open.value && root.value && !root.value.contains(event.target)) close(); };
const onKey = event => { if (event.key === "Escape") close(); };
watch(() => route.fullPath, close);
onMounted(() => { document.addEventListener("pointerdown", onDocument); document.addEventListener("keydown", onKey); });
onBeforeUnmount(() => { document.removeEventListener("pointerdown", onDocument); document.removeEventListener("keydown", onKey); });

const goSpace = () => { close(); router.push("/profil"); };
const logout = async () => {
  failed.value = false;
  try {
    await signOut(auth);
    userStore.logout();
    close();
    await router.push("/login");
  } catch (error) {
    console.error("Sign out error", error);
    failed.value = true;
  }
};
</script>

<template>
  <div ref="root" class="am">
    <button type="button" class="am-btn" :class="{ 'am-btn--on': open }" data-guide="account" :aria-expanded="open" aria-haspopup="menu" :aria-label="`Mon compte, ${name}`" @click="open = !open">
      <img :src="photo" :alt="`Photo de ${name}`" />
      <span v-if="badge" class="am-dot" aria-hidden="true"></span>
    </button>
    <Transition name="am-pop">
      <div v-if="open" class="am-card" role="menu">
        <img class="am-big" :src="photo" :alt="`Photo de ${name}`" />
        <strong>{{ name }}</strong>
        <button type="button" class="am-go" role="menuitem" @click="goSpace">Accéder à mon espace</button>
        <button type="button" class="am-out" role="menuitem" @click="logout">Se déconnecter</button>
        <p v-if="failed" class="am-err" role="alert">Impossible de te déconnecter. Réessaie.</p>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.am { position: relative; flex: 0 0 auto; }
.am-btn { position: relative; display: block; width: 40px; height: 40px; padding: 0; border: 2px solid #fff; border-radius: 50%; background: none; box-shadow: 0 2px 10px rgba(60, 30, 120, .18); cursor: pointer; transition: box-shadow .18s ease, transform .18s ease; }
.am-btn img { display: block; width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
.am-btn:hover { transform: translateY(-1px); }
.am-btn--on, .am-btn:focus-visible { outline: none; box-shadow: 0 0 0 3px #ff3d81; }
.am-dot { position: absolute; top: -2px; right: -2px; width: 12px; height: 12px; border: 2px solid #fff; border-radius: 50%; background: #d65b54; }
.am-card { position: absolute; top: calc(100% + 12px); right: 0; z-index: 70; display: grid; justify-items: center; gap: 10px; width: 260px; padding: 20px 16px 14px; border: 1px solid rgba(120, 100, 180, .16); border-radius: 22px; color: #1a1530; background: #fff; box-shadow: 0 22px 54px rgba(40, 20, 90, .24); transform-origin: top right; }
.am-big { width: 68px; height: 68px; border: 3px solid #fff; border-radius: 50%; object-fit: cover; box-shadow: 0 8px 22px rgba(139, 108, 240, .4); }
.am-card strong { max-width: 100%; overflow: hidden; font: 700 16px 'Space Grotesk', sans-serif; text-overflow: ellipsis; white-space: nowrap; }
.am-go { width: 100%; padding: 12px; border: 0; border-radius: 99px; color: #fff; background: linear-gradient(90deg, #ff3d81, #ff9a3d); box-shadow: 0 8px 22px rgba(255, 61, 129, .26); font: 700 13.5px 'DM Sans', sans-serif; cursor: pointer; }
.am-go:hover { filter: brightness(1.05); }
.am-out { padding: 8px 12px; border: 0; border-radius: 99px; color: #c8374f; background: none; font: 600 12.5px 'DM Sans', sans-serif; cursor: pointer; }
.am-out:hover { background: rgba(200, 55, 79, .09); }
.am-err { margin: 0; color: #c8374f; font-size: 12px; }
.am-pop-enter-active, .am-pop-leave-active { transition: opacity .16s ease, transform .18s cubic-bezier(.22, .8, .3, 1); }
.am-pop-enter-from, .am-pop-leave-to { opacity: 0; transform: translateY(-6px) scale(.96); }
html[data-theme="dark"] .am-btn { border-color: #1a1530; }
html[data-theme="dark"] .am-card { border-color: #2a2e40; color: #f4f6ff; background: #14102b; box-shadow: 0 22px 54px rgba(0, 0, 0, .6); }
html[data-theme="dark"] .am-big { border-color: #14102b; }
@media (prefers-reduced-motion: reduce) { .am-pop-enter-active, .am-pop-leave-active { transition: none; } }
</style>
