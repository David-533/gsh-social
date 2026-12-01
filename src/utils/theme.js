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
