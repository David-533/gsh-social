import { ref } from "vue";
import { setUserBlocked, subscribeBlockedUsers } from "./messageService";

// Liste des membres que j'ai bloqués, partagée par tout l'écran (Communauté, Profil, Paramètres…).
// Une seule écoute Firestore, lancée par la mise en page une fois connecté.
export const blockedIds = ref([]);

let stop = null;
let watchedUid = "";

export function watchBlocked(uid) {
  if (!uid || watchedUid === uid) return;
  stop?.();
  watchedUid = uid;
  blockedIds.value = [];
  stop = subscribeBlockedUsers(uid, ids => { blockedIds.value = ids; }, error => {
    console.error("Blocked members error", error);
    stop = null;
    watchedUid = "";
  });
}

export function unwatchBlocked() {
  stop?.();
  stop = null;
  watchedUid = "";
  blockedIds.value = [];
}

export const isBlocked = uid => blockedIds.value.includes(uid);
export const blockMember = (myUid, targetUid) => setUserBlocked(myUid, targetUid, true);
export const unblockMember = (myUid, targetUid) => setUserBlocked(myUid, targetUid, false);
