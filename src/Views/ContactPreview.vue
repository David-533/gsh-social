<script setup>
import { computed, ref } from "vue";
import ContactStaffDialog from "../components/ContactStaffDialog.vue";

const open = ref(false);
const requests = ref([
  { id: 1, category: "Question", date: "Aujourd’hui, 09:40", text: "Est-ce qu’on peut changer son pseudo après l’inscription ?", reply: "Bonjour ! Oui, va dans Profil puis « Modifier le profil » : tu peux y changer ton pseudo.", replyDate: "Aujourd’hui, 10:15", unread: true },
  { id: 2, category: "Bug", date: "Hier, 18:02", text: "Impossible d’envoyer une photo dans un groupe depuis mon iPhone.", reply: "", unread: false },
  { id: 3, category: "Autre", date: "Lundi, 11:20", text: "Super application ! Une idée : épingler une conversation.", reply: "Merci ! Bonne idée, je la note pour une prochaine mise à jour.", replyDate: "Lundi, 19:30", unread: false },
]);
const openId = ref(null);
const unreadCount = computed(() => requests.value.filter(r => r.unread).length);
function toggle(r) {
  openId.value = openId.value === r.id ? null : r.id;
  r.unread = false;
}
const send = () => new Promise(resolve => setTimeout(resolve, 900));
</script>

<template>
  <main class="contact-preview">
    <h1>Aperçu : contacter le staff (développement)</h1>
    <section>
      <div class="head"><h2>Aide <b v-if="unreadCount" class="badge">{{ unreadCount }}</b></h2></div>
      <div class="row">
        <div><strong>Contacter le staff</strong><p>Un bug, une question ou un contenu à signaler ? Écris-nous.</p></div>
        <button type="button" @click="open = true">Écrire</button>
      </div>
      <div class="mine">
        <h3>Mes demandes</h3>
        <ul>
          <li v-for="r in requests" :key="r.id">
            <button type="button" class="req" :class="{ open: openId === r.id }" @click="toggle(r)">
              <span class="req-top"><i>{{ r.category }}</i><span>{{ r.date }}</span><em v-if="r.unread" class="dot"></em><span class="state" :class="r.reply ? 'ok' : 'wait'">{{ r.reply ? "Répondu" : "En attente" }}</span></span>
              <span class="req-text">{{ r.text }}</span>
            </button>
            <div v-if="openId === r.id" class="thread">
              <div class="me"><small>Toi · {{ r.date }}</small><p>{{ r.text }}</p></div>
              <div v-if="r.reply" class="staff"><small>Le staff · {{ r.replyDate }}</small><p>{{ r.reply }}</p></div>
              <p v-else class="wait-note">Le staff n’a pas encore répondu. Tu auras une pastille rouge ici dès qu’il y aura une réponse.</p>
            </div>
          </li>
        </ul>
      </div>
    </section>
    <ContactStaffDialog v-if="open" :send="send" @close="open = false" />
  </main>
</template>

<style scoped>
.contact-preview { max-width: 760px; margin: 40px auto; padding: 0 24px; font-family: 'DM Sans', sans-serif; }
h1 { font-size: 18px; color: #68756e; }
.head { padding-bottom: 12px; border-bottom: 1px solid #dfe6de; }
h2 { margin: 0; color: #263c31; font: 600 16px 'Space Grotesk', sans-serif; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 18px 0; border-bottom: 1px solid #e6ebe5; }
strong { color: #263c31; font-size: 13px; }
p { margin: 5px 0 0; color: #718078; font-size: 12px; }
.badge { margin-left: 6px; padding: 1px 7px; border-radius: 10px; color: #fff; background: #d0594a; font: 700 11px 'DM Sans', sans-serif; vertical-align: middle; }
.mine { margin-top: 6px; }
.mine h3 { margin: 14px 0 8px; color: #405c47; font-size: 13px; }
.mine ul { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.req { display: grid; width: 100%; gap: 4px; padding: 11px 13px; border: 1px solid #e1e8df; border-radius: 8px; background: #fff; text-align: left; cursor: pointer; }
.req.open { border-color: #7fae5a; }
.req-top { display: flex; align-items: center; gap: 8px; font-size: 11px; color: #7d8b81; }
.req-top i { color: #4f7a5a; font-style: normal; font-weight: 700; }
.req-top .dot { width: 8px; height: 8px; margin-left: auto; border-radius: 50%; background: #d0594a; }
.req-top .state { margin-left: auto; padding: 2px 8px; border-radius: 10px; font-weight: 700; }
.req-top .dot + .state { margin-left: 0; }
.state.ok { color: #1f5a45; background: #dff1e7; }
.state.wait { color: #7a5a12; background: #fff1c9; }
.req-text { color: #405c47; font-size: 13px; }
.thread { display: grid; gap: 8px; margin: 6px 0 4px 14px; padding-left: 12px; border-left: 2px solid #dfe6dc; }
.thread small { color: #7d8b81; font-size: 11px; }
.thread p { margin: 3px 0 0; font-size: 13px; line-height: 1.5; color: #23332d; }
.thread .staff { padding: 10px 12px; border-radius: 8px; background: #eaf5dc; }
.thread .me { padding: 10px 12px; border-radius: 8px; background: #f3f6f1; }
.wait-note { color: #7d8b81 !important; font-size: 12px !important; }
button { padding: 9px 12px; border: 1px solid #dfe6dc; border-radius: 4px; background: #fff; color: #405c47; font: 600 11px 'DM Sans', sans-serif; cursor: pointer; }
</style>
