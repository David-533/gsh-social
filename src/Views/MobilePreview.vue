<template>
  <main class="stage">
    <div class="phone">
      <iframe :src="`${base}apercu-actualites`" title="Aperçu mobile (390 × 844)"></iframe>
    </div>
    <p>iPhone 390 × 844 — fais défiler dans le cadre</p>
  </main>
</template>

<script setup>
const base = import.meta.env.BASE_URL;
</script>

<style scoped>
.stage { display: grid; min-height: 100svh; place-items: center; align-content: center; gap: 14px; padding: 20px; background: #dfe5dd; font-family: 'DM Sans', sans-serif; }
.phone { width: 418px; height: 872px; max-height: calc(100svh - 70px); padding: 14px; border-radius: 46px; background: #111; box-shadow: 0 24px 60px rgba(0,0,0,.35); }
iframe { display: block; width: 100%; height: 100%; border: 0; border-radius: 34px; background: #f5f7f3; }
p { margin: 0; color: #526158; font-size: 12px; }
</style>
