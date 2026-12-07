<script setup>
import { ref } from "vue";
import NewsStream from "../components/NewsStream.vue";
import { entertainmentThemes, newsThemes } from "../utils/newsConfig";

const active = ref("Actualité");
const columns = [
  { title: "Actualité", themes: newsThemes },
  { title: "Divertissement", themes: entertainmentThemes },
];
</script>

<template>
  <main class="preview">
    <div class="tabs" role="group" aria-label="Choisir un fil">
      <button v-for="column in columns" :key="column.title" type="button" :aria-pressed="active === column.title" @click="active = column.title">{{ column.title }}</button>
    </div>
    <section v-for="column in columns" :key="column.title" class="column" :class="{ inactive: active !== column.title }">
      <h1>{{ column.title }}</h1>
      <div class="scroll"><NewsStream :themes="column.themes" /></div>
    </section>
  </main>
</template>

<style scoped>
.preview { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 34px; max-width: 1120px; margin: 0 auto; padding: 24px 20px; font-family: 'DM Sans', sans-serif; --paper: #f5f7f3; }
.tabs { display: none; }
.column { display: grid; align-content: start; gap: 10px; min-width: 0; }
.scroll { max-height: calc(100svh - 120px); overflow-y: auto; scrollbar-width: none; }
.scroll::-webkit-scrollbar { display: none; }
h1 { margin: 0; padding-bottom: 12px; border-bottom: 1px solid #dfe7df; color: #263c31; font: 600 17px 'Space Grotesk', sans-serif; }
@media (max-width: 760px) {
  .preview { display: block; padding: 14px; }
  .tabs { display: flex; gap: 4px; padding: 3px; margin-bottom: 14px; border: 1px solid #dfe6dc; border-radius: 5px; background: #eaf0e9; }
  .tabs button { min-height: 38px; flex: 1; border: 0; border-radius: 3px; color: #617267; background: transparent; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
  .tabs button[aria-pressed="true"] { color: #19382f; background: #fff; box-shadow: 0 1px 3px rgba(20,40,28,.12); }
  .inactive { display: none; }
  .scroll { max-height: none; overflow: visible; padding: 0; }
  h1 { display: none; }
}
</style>
