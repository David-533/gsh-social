import { ref } from "vue";

const readTheme = () => {
  try {
    return localStorage.getItem("sio:theme") === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
};

export const theme = ref(readTheme());

export const setTheme = value => {
  theme.value = value === "dark" ? "dark" : "light";
  if (typeof document !== "undefined") document.documentElement.dataset.theme = theme.value;
  try {
    localStorage.setItem("sio:theme", theme.value);
  } catch {
    return;
  }
};

if (typeof document !== "undefined") document.documentElement.dataset.theme = theme.value;

// Les barres du téléphone reprennent la couleur de l'en-tête et du menu du bas. On suit l'attribut data-theme,
// car l'espace admin impose le sombre sans passer par setTheme.
if (typeof document !== "undefined" && typeof MutationObserver !== "undefined") {
  const paintBars = () => document.querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", document.documentElement.dataset.theme === "dark" ? "#000000" : "#ffffff");
  new MutationObserver(paintBars).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  paintBars();
}
