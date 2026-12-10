import { ref } from "vue";

// Vrai quand le compte connecté est un admin : il n'a que l'espace admin (rempli par le routeur).
export const adminSession = ref(false);
