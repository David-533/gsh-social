import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";
import router from "./router";
// Polices servies par l’application elle-même (rien n’est demandé à Google).
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/500.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/dm-sans/700.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import "./styles/theme.css";
import "./styles/cerclia.css";
import "./utils/theme";

createApp(App)
	.use(createPinia())
	.use(router)
	.mount("#app");
