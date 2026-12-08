<script setup>
// Aperçu de développement : données fictives. Le vrai document utilisera les données du compte connecté.
const exportedAt = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
const data = {
  pseudo: "David",
  email: "david@exemple.fr",
  method: "E-mail et mot de passe",
  created: "12 septembre 2026",
  verified: true,
  visibility: "Profil public",
};
const print = () => window.print();
</script>

<template>
  <main class="export-page">
    <div class="toolbar no-print">
      <div>
        <h1>Mes données</h1>
        <p>Voici un résumé lisible des informations que SIO Social conserve sur toi.</p>
      </div>
      <div class="toolbar-actions">
        <button type="button" class="primary" @click="print">Enregistrer en PDF</button>
        <button type="button" class="link">Version technique (JSON)</button>
      </div>
    </div>

    <article class="sheet">
      <header class="sheet-head">
        <div class="brand"><span>S</span><strong>SIO<em>/</em>SOCIAL</strong></div>
        <div class="doc-title">
          <h2>Mes données personnelles</h2>
          <p>Exportées le {{ exportedAt }}</p>
        </div>
      </header>

      <section>
        <h3>Compte</h3>
        <dl>
          <div><dt>Pseudo</dt><dd>{{ data.pseudo }}</dd></div>
          <div><dt>Adresse e-mail</dt><dd>{{ data.email }} <span class="ok" v-if="data.verified">✓ confirmée</span></dd></div>
          <div><dt>Connexion</dt><dd>{{ data.method }}</dd></div>
          <div><dt>Compte créé le</dt><dd>{{ data.created }}</dd></div>
          <div><dt>Profil</dt><dd>{{ data.visibility }}</dd></div>
        </dl>
      </section>

      <section class="rights">
        <h3>Tes droits</h3>
        <p>Tu peux à tout moment modifier ton profil ou supprimer ton compte depuis les Paramètres.</p>
      </section>

    </article>
  </main>
</template>

<style scoped>
.export-page { max-width: 820px; margin: 0 auto; padding: 28px 20px 60px; color: #23332d; font-family: 'DM Sans', sans-serif; }
.toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 20px; }
.toolbar h1 { margin: 0; color: #19382f; font: 600 22px 'Space Grotesk', sans-serif; }
.toolbar p { margin: 4px 0 0; color: #68756e; font-size: 13px; }
.toolbar-actions { display: flex; align-items: center; gap: 14px; }
.primary { padding: 11px 16px; border: 0; border-radius: 5px; color: #19382f; background: #c9ef74; font: 700 13px 'DM Sans', sans-serif; cursor: pointer; }
.link { padding: 0; border: 0; color: #2f6b4a; background: none; font: 700 12px 'DM Sans', sans-serif; text-decoration: underline; cursor: pointer; }
.sheet { padding: 40px 44px; border: 1px solid #dfe6dc; border-radius: 6px; background: #fff; box-shadow: 0 8px 30px rgba(25,56,47,.08); }
.sheet-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-bottom: 22px; border-bottom: 2px solid #c9ef74; }
.brand { display: flex; align-items: center; gap: 10px; font: 700 18px 'Space Grotesk', sans-serif; color: #19382f; }
.brand span { display: grid; width: 34px; height: 34px; place-items: center; border-radius: 6px; color: #19382f; background: #c9ef74; font-size: 18px; }
.brand em { color: #7fae5a; font-style: normal; }
.doc-title { text-align: right; }
.doc-title h2 { margin: 0; color: #19382f; font: 600 18px 'Space Grotesk', sans-serif; }
.doc-title p { margin: 3px 0 0; color: #7d8b81; font-size: 12px; }
section { margin-top: 26px; }
h3 { margin: 0 0 10px; padding-bottom: 6px; border-bottom: 1px solid #e6ebe5; color: #2f6b4a; font: 700 12px 'DM Sans', sans-serif; letter-spacing: .08em; text-transform: uppercase; }
dl { display: grid; gap: 10px; margin: 0; }
dl > div { display: grid; grid-template-columns: 160px 1fr; gap: 12px; }
dt { color: #7d8b81; font-size: 13px; }
dd { margin: 0; font-size: 14px; font-weight: 600; line-height: 1.5; overflow-wrap: anywhere; }
.ok { margin-left: 6px; padding: 2px 8px; border-radius: 10px; color: #1f5a45; background: #dff1e7; font-size: 11px; font-weight: 700; }
.rights p { margin: 0; color: #4f5f56; font-size: 13px; line-height: 1.6; }
@media (max-width: 600px) {
  .sheet { padding: 24px 18px; }
  .sheet-head { flex-direction: column; align-items: flex-start; }
  .doc-title { text-align: left; }
  dl > div { grid-template-columns: 1fr; gap: 2px; }
}
@media print {
  .no-print { display: none !important; }
  .export-page { padding: 0; }
  .sheet { border: 0; box-shadow: none; padding: 0; }
}
</style>
