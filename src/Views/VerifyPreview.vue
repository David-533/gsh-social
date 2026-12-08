<script setup>
import EmailVerifyBanner from "../components/EmailVerifyBanner.vue";
</script>

<template>
  <main class="verify-preview">
    <h1>Aperçu du bandeau de confirmation (développement)</h1>
    <p>Compte simulé : aucun appel à Firebase. Le 1er clic sur « J’ai confirmé » échoue, le 2e réussit.</p>
    <EmailVerifyBanner demo />
  </main>
</template>

<style scoped>
.verify-preview { max-width: 900px; margin: 40px auto; padding: 0 24px; font-family: 'DM Sans', sans-serif; }
h1 { font-size: 20px; }
p { color: #68756e; font-size: 14px; }
</style>
