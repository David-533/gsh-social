<script setup>
import { ref } from "vue";
import ContactStaffDialog from "../components/ContactStaffDialog.vue";

const open = ref(false);
const send = () => new Promise(resolve => setTimeout(resolve, 900));
</script>

<template>
  <main class="contact-preview">
    <h1>Aperçu : contacter le staff (développement)</h1>
    <section>
      <div class="head"><h2>Aide</h2></div>
      <div class="row">
        <div><strong>Contacter le staff</strong><p>Un bug, une question ou un contenu à signaler ? Écris-nous.</p></div>
        <button type="button" @click="open = true">Écrire</button>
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
button { padding: 9px 12px; border: 1px solid #dfe6dc; border-radius: 4px; background: #fff; color: #405c47; font: 600 11px 'DM Sans', sans-serif; cursor: pointer; }
</style>
