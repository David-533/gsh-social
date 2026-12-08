<script setup>
// Aperçu de développement : données fictives, rien n'est enregistré.
import { computed, ref } from "vue";

const ICONS = { like: "♥", comment: "💬", friend: "＋", message: "✉", group: "◎" };

const seed = () => [
  { id: 1, type: "friend", who: "Léa", text: "veut faire partie de ton cercle", time: "il y a 2 min", unread: true, request: true },
  { id: 2, type: "comment", who: "Tom", text: "a commenté ta photo : « Superbe vue ! »", time: "il y a 14 min", unread: true },
  { id: 3, type: "like", who: "Inès", text: "a aimé ta publication", time: "il y a 1 h", unread: true },
  { id: 4, type: "message", who: "Hugo", text: "t'a envoyé un message", time: "il y a 3 h", unread: false },
  { id: 5, type: "group", who: "Les copains", text: "Maxime t'a ajouté au groupe", time: "hier", unread: false },];

const items = ref(seed());
const open = ref(true);
const empty = ref(false);

const list = computed(() => (empty.value ? [] : items.value));
const unreadCount = computed(() => list.value.filter(n => n.unread).length);
const fresh = computed(() => list.value.filter(n => n.unread));
const older = computed(() => list.value.filter(n => !n.unread));

const read = n => { n.unread = false; };
const readAll = () => items.value.forEach(n => { n.unread = false; });
const answer = (n, label) => { n.request = false; n.unread = false; n.text = label === "ok" ? "fait maintenant partie de ton cercle ✓" : "demande refusée"; };
const reset = () => { items.value = seed(); empty.value = false; open.value = true; };
</script>

<template>
  <main class="np">
    <header class="np-intro">
      <h1>Notifications — visuel test</h1>
      <p>Clique sur la cloche, sur une notification, sur « Accepter »… rien n'est enregistré.</p>
      <div class="np-tools">
        <button type="button" @click="reset">Recommencer</button>
        <button type="button" @click="empty = !empty">{{ empty ? "Remettre des notifications" : "Voir quand c'est vide" }}</button>
      </div>
    </header>

    <div class="np-stage">
      <!-- ORDINATEUR -->
      <section class="desk">
        <span class="label">Sur ordinateur</span>
        <div class="desk-bar">
          <div class="brand"><span>S</span><strong>SIO<em>/</em>SOCIAL</strong></div>
          <nav><i>Accueil</i><i>Communauté</i><i>Messages</i></nav>
          <button type="button" class="bell" :class="{ on: open }" aria-label="Notifications" @click="open = !open">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/></svg>
            <b v-if="unreadCount" class="badge">{{ unreadCount }}</b>
          </button>
        </div>

        <Transition name="pop">
          <div v-if="open" class="panel">
            <div class="panel-head">
              <strong>Notifications</strong>
              <button v-if="unreadCount" type="button" class="link" @click="readAll">Tout marquer comme lu</button>
            </div>

            <div v-if="!list.length" class="empty">
              <span>🔔</span>
              <strong>Rien de nouveau</strong>
              <p>Quand quelqu'un aimera, commentera ou t'écrira, tu le verras ici.</p>
            </div>

            <template v-else>
              <p v-if="fresh.length" class="group-title">Nouveau</p>
              <article v-for="n in fresh" :key="n.id" class="item unread" @click="read(n)">
                <span class="ico" :data-t="n.type">{{ ICONS[n.type] }}</span>
                <div class="txt">
                  <p><b>{{ n.who }}</b> {{ n.text }}</p>
                  <small>{{ n.time }}</small>
                  <div v-if="n.request" class="req">
                    <button type="button" class="ok" @click.stop="answer(n, 'ok')">Accepter</button>
                    <button type="button" class="no" @click.stop="answer(n, 'no')">Refuser</button>
                  </div>
                </div>
                <i class="dot" />
              </article>

              <p v-if="older.length" class="group-title">Plus tôt</p>
              <article v-for="n in older" :key="n.id" class="item">
                <span class="ico" :data-t="n.type">{{ ICONS[n.type] }}</span>
                <div class="txt">
                  <p><b>{{ n.who }}</b> {{ n.text }}</p>
                  <small>{{ n.time }}</small>
                </div>
              </article>
            </template>
          </div>
        </Transition>
      </section>

      <!-- TÉLÉPHONE -->
      <section class="mob">
        <span class="label">Sur téléphone</span>
        <div class="phone">
          <div class="phone-top">
            <strong>Notifications</strong>
            <button v-if="unreadCount" type="button" class="link" @click="readAll">Tout lu</button>
          </div>
          <div class="phone-body">
            <div v-if="!list.length" class="empty">
              <span>🔔</span>
              <strong>Rien de nouveau</strong>
              <p>Tu seras prévenu ici.</p>
            </div>
            <template v-else>
              <article v-for="n in list" :key="n.id" class="item" :class="{ unread: n.unread }" @click="read(n)">
                <span class="ico" :data-t="n.type">{{ ICONS[n.type] }}</span>
                <div class="txt">
                  <p><b>{{ n.who }}</b> {{ n.text }}</p>
                  <small>{{ n.time }}</small>
                  <div v-if="n.request" class="req">
                    <button type="button" class="ok" @click.stop="answer(n, 'ok')">Accepter</button>
                    <button type="button" class="no" @click.stop="answer(n, 'no')">Refuser</button>
                  </div>
                </div>
                <i v-if="n.unread" class="dot" />
              </article>
            </template>
          </div>
          <nav class="phone-nav">
            <span>Accueil</span><span>Communauté</span><span>Recherche</span>
            <span class="cur">
              Notifs
              <b v-if="unreadCount" class="badge sm">{{ unreadCount }}</b>
            </span>
            <span>Messages</span>
          </nav>
        </div>
      </section>
    </div>

    <ul class="np-types">
      <li><span class="ico" data-t="like">♥</span> J'aime</li>
      <li><span class="ico" data-t="comment">💬</span> Commentaire</li>
      <li><span class="ico" data-t="friend">＋</span> Demande dans ton cercle</li>
      <li><span class="ico" data-t="message">✉</span> Message</li>
      <li><span class="ico" data-t="group">◎</span> Groupe</li>
    </ul>
  </main>
</template>

<style scoped>
.np { min-height: 100vh; padding: 28px 20px 60px; color: #23332d; background: #f2f5ef; font-family: 'DM Sans', sans-serif; }
.np-intro { max-width: 1040px; margin: 0 auto 22px; }
.np-intro h1 { margin: 0; color: #19382f; font: 600 22px 'Space Grotesk', sans-serif; }
.np-intro p { margin: 4px 0 12px; color: #68756e; font-size: 13px; }
.np-tools { display: flex; flex-wrap: wrap; gap: 8px; }
.np-tools button { padding: 8px 12px; border: 1px solid #cfd9cc; border-radius: 5px; color: #19382f; background: #fff; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.np-stage { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 28px; max-width: 1040px; margin: 0 auto; align-items: start; }
.label { display: block; margin-bottom: 8px; color: #7d8b81; font: 700 11px 'DM Sans', sans-serif; letter-spacing: .08em; text-transform: uppercase; }

.desk { position: relative; }
.desk-bar { display: flex; align-items: center; gap: 18px; padding: 10px 16px; border: 1px solid #dfe6dc; border-radius: 6px; background: #fff; }
.brand { display: flex; align-items: center; gap: 9px; color: #19382f; font: 700 15px 'Space Grotesk', sans-serif; }
.brand span { display: grid; width: 30px; height: 30px; place-items: center; border-radius: 6px; background: #c9ef74; }
.brand em { color: #7fae5a; font-style: normal; }
.desk-bar nav { display: flex; gap: 16px; margin-left: 8px; color: #68756e; font-size: 13px; font-style: normal; }
.desk-bar nav i { font-style: normal; }
.bell { position: relative; display: grid; width: 40px; height: 40px; margin-left: auto; place-items: center; border: 0; border-radius: 50%; color: #19382f; background: transparent; cursor: pointer; }
.bell:hover, .bell.on { background: #e8f1dc; }
.badge { position: absolute; top: 2px; right: 0; min-width: 18px; padding: 0 5px; border-radius: 9px; color: #fff; background: #d6453d; font: 700 11px/18px 'DM Sans', sans-serif; text-align: center; }
.badge.sm { top: -4px; right: 2px; min-width: 16px; font-size: 10px; line-height: 16px; }

.panel { width: 380px; max-width: 100%; margin: 8px 0 0 auto; border: 1px solid #dfe6dc; border-radius: 8px; background: #fff; box-shadow: 0 14px 40px rgba(25,56,47,.16); overflow: hidden; }
.panel-head, .phone-top { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px; border-bottom: 1px solid #edf1ea; }
.panel-head strong, .phone-top strong { color: #19382f; font: 600 15px 'Space Grotesk', sans-serif; }
.link { padding: 0; border: 0; color: #2f6b4a; background: none; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.link:hover { text-decoration: underline; }
.group-title { margin: 0; padding: 10px 16px 4px; color: #7d8b81; font: 700 11px 'DM Sans', sans-serif; letter-spacing: .08em; text-transform: uppercase; }

.item { position: relative; display: flex; gap: 12px; padding: 12px 16px; cursor: pointer; }
.item:hover { background: #f7faf4; }
.item.unread { background: #f3f9e8; }
.ico { display: grid; flex: 0 0 auto; width: 36px; height: 36px; place-items: center; border-radius: 50%; color: #19382f; background: #e8f1dc; font-size: 15px; font-style: normal; font-weight: 700; }
.ico[data-t="like"] { color: #c2384f; background: #fde6ea; }
.ico[data-t="comment"] { background: #e3eefb; }
.ico[data-t="friend"] { color: #1f5a45; background: #dff1e7; font-size: 18px; }
.ico[data-t="message"] { color: #5b4bb3; background: #ece9fb; }
.ico[data-t="group"] { color: #8a5a00; background: #fbefd2; }
.txt { min-width: 0; flex: 1; }
.txt p { margin: 0; font-size: 13.5px; line-height: 1.4; overflow-wrap: anywhere; }
.txt small { color: #7d8b81; font-size: 11.5px; }
.dot { align-self: center; flex: 0 0 auto; width: 9px; height: 9px; border-radius: 50%; background: #3f9b5f; }
.req { display: flex; gap: 8px; margin-top: 8px; }
.req button { padding: 7px 14px; border: 0; border-radius: 5px; font: 700 12px 'DM Sans', sans-serif; cursor: pointer; }
.req .ok { color: #19382f; background: #c9ef74; }
.req .no { color: #4f5f56; background: #e9eee6; }

.empty { display: grid; justify-items: center; gap: 4px; padding: 34px 24px; text-align: center; }
.empty span { font-size: 30px; }
.empty strong { color: #19382f; font: 600 15px 'Space Grotesk', sans-serif; }
.empty p { margin: 0; color: #68756e; font-size: 13px; line-height: 1.5; }

.phone { overflow: hidden; border: 8px solid #19382f; border-radius: 30px; background: #fff; }
.phone-body { height: 470px; overflow-y: auto; }
.phone .item { padding: 11px 14px; }
.phone-nav { display: flex; justify-content: space-around; padding: 8px 4px 10px; border-top: 1px solid #edf1ea; color: #7d8b81; font-size: 8.5px; font-weight: 700; }
.phone-nav span { position: relative; padding: 4px 6px; }
.phone-nav .cur { color: #19382f; border-radius: 6px; background: #e8f1dc; }

.np-types { display: flex; flex-wrap: wrap; gap: 8px 18px; max-width: 1040px; margin: 26px auto 0; padding: 14px 16px; border: 1px solid #dfe6dc; border-radius: 6px; background: #fff; list-style: none; font-size: 12.5px; }
.np-types li { display: flex; align-items: center; gap: 8px; }
.np-types .ico { width: 26px; height: 26px; font-size: 12px; }

.pop-enter-active, .pop-leave-active { transition: opacity .18s ease, transform .18s ease; }
.pop-enter-from, .pop-leave-to { opacity: 0; transform: translateY(-6px); }

@media (max-width: 860px) { .np-stage { grid-template-columns: 1fr; } .phone { max-width: 340px; margin: 0 auto; } }
</style>
