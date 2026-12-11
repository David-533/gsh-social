<script setup>
defineProps({
  pseudo: { type: String, default: "" },
  busy: { type: Boolean, default: false },
});
defineEmits(["confirm", "cancel"]);
</script>

<template>
  <div class="block-backdrop" role="dialog" aria-modal="true" aria-labelledby="block-title" @click.self="$emit('cancel')" @keydown.esc="$emit('cancel')">
    <div class="block-dialog">
      <h3 id="block-title">Bloquer {{ pseudo }} ?</h3>
      <p>Tu ne verras plus ses publications ni ses commentaires, et vous ne pourrez plus vous écrire. {{ pseudo }} n’est pas prévenu. Tu peux le débloquer à tout moment dans Paramètres.</p>
      <div class="block-actions">
        <button type="button" @click="$emit('cancel')">Annuler</button>
        <button type="button" class="block-danger" :disabled="busy" @click="$emit('confirm')">{{ busy ? "Blocage…" : "Bloquer" }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.block-backdrop { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; padding: 20px; background: rgba(20, 35, 30, .45); }
.block-dialog { width: min(380px, 100%); padding: 20px; border-radius: 14px; color: #233b30; background: #fff; box-shadow: 0 10px 30px rgba(0, 0, 0, .25); }
.block-dialog h3 { margin: 0 0 8px; font-size: 16px; }
.block-dialog p { margin: 0 0 16px; color: #53625b; font-size: 13px; line-height: 1.5; }
.block-actions { display: flex; justify-content: flex-end; gap: 8px; }
.block-actions button { padding: 9px 14px; border: 1px solid #dfe6dc; border-radius: 8px; color: #34423a; background: #fff; font: 600 13px 'DM Sans', sans-serif; cursor: pointer; }
.block-actions .block-danger { border-color: #a64e43; color: #fff; background: #a64e43; }
.block-actions button:disabled { opacity: .6; cursor: default; }
html[data-theme="dark"] .block-dialog { color: #f4f6ff; background: #11131c; }
html[data-theme="dark"] .block-dialog p { color: #c9cee4; }
html[data-theme="dark"] .block-actions button:not(.block-danger) { border-color: #2a2e40; color: #f4f6ff; background: #1a1d29; }
/* Mode sombre : reprise des couleurs vertes du thème clair en noir et bleu. */
html[data-theme="dark"] .block-backdrop { background: rgba(0,0,0,0.60); }
html[data-theme="dark"] .block-dialog { color: #f4f6ff; }
html[data-theme="dark"] .block-dialog p { color: #c9cee4; }
</style>
