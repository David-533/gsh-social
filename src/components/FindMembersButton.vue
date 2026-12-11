<template>
  <button type="button" class="fm-btn">
    <span class="fm-faces" aria-hidden="true"><i></i><i></i><i>+</i></span>
    <span class="fm-text"><strong>Trouver des membres</strong><small>Suivez-vous pour vous inviter</small></span>
    <span class="fm-go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>
  </button>
</template>

<style>
/* Hors « scoped » pour pouvoir suivre le thème ; le préfixe fm- évite les collisions. */
button.fm-btn[type="button"] { --fm-accent: #5f9420; --fm-mine: #c9ef74; --fm-on-mine: #19382f; --fm-bg: #f3fbe1; --fm-ring: rgba(95, 148, 32, .5); --fm-edge: #fff; --fm-soft: #4b5a52; display: flex; width: 100%; align-items: center; gap: 9px; padding: 11px 12px; border: 1.5px solid var(--fm-accent); border-radius: 18px; color: #15251e; background: var(--fm-bg); font-family: 'DM Sans', sans-serif; text-align: left; cursor: pointer; transition: transform .15s ease; animation: fm-pulse 2.6s ease-out infinite; }
html[data-theme="dark"] button.fm-btn[type="button"] { --fm-accent: #8b9bff; --fm-mine: #8b9bff; --fm-on-mine: #07080d; --fm-bg: #1a1f3a; --fm-ring: rgba(139, 155, 255, .55); --fm-edge: #11131c; --fm-soft: #c9cee4; color: #f4f6ff; }
button.fm-btn[type="button"]:hover { transform: translateY(-2px); }
button.fm-btn[type="button"]:active { transform: scale(.97); }
.fm-faces { display: flex; flex: 0 0 auto; }
.fm-faces i { width: 28px; height: 28px; margin-left: -12px; border: 2px solid var(--fm-edge); border-radius: 50%; background: #c2557e; font-style: normal; animation: fm-bob 2.6s ease-in-out infinite; }
.fm-faces i:first-child { margin-left: 0; }
.fm-faces i:nth-child(2) { background: #3d7bc4; animation-delay: .15s; }
.fm-faces i:nth-child(3) { display: grid; place-items: center; color: var(--fm-on-mine); background: var(--fm-mine); font: 700 18px/1 sans-serif; animation-delay: .3s; }
.fm-text { min-width: 0; flex: 1; }
.fm-text strong { display: block; font-size: 13px; }
.fm-text small { display: block; color: var(--fm-soft); font-size: 11px; }
.fm-go { display: grid; width: 32px; height: 32px; flex: 0 0 32px; place-items: center; border-radius: 50%; color: var(--fm-on-mine); background: var(--fm-mine); }
button.fm-btn[type="button"] .fm-go svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 2.4; }
@keyframes fm-pulse { 0% { box-shadow: 0 0 0 0 var(--fm-ring); } 70%, 100% { box-shadow: 0 0 0 10px transparent; } }
@keyframes fm-bob { 12% { transform: translateY(-4px); } 24% { transform: none; } }
@media (prefers-reduced-motion: reduce) { button.fm-btn[type="button"], .fm-faces i { animation: none; } }
</style>
