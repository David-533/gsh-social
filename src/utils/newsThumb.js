import { defaultVisual, themeVisuals } from "./newsConfig.js";

// Vignette d'un article du fil : couleurs du thème, avec une variante (angle, teinte légère, motif) calculée à partir du titre.
// Un même article garde toujours la même vignette, deux articles d'un même thème ne se ressemblent pas tout à fait.
export const hashText = text => {
  let hash = 0;
  for (const char of String(text)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash;
};

// Décale légèrement la teinte d'une couleur #rrggbb.
export const shiftHue = (hex, degrees) => {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const light = (max + min) / 2;
  let hue = 0;
  let saturation = 0;
  if (delta) {
    saturation = light > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    if (max === r) hue = (g - b) / delta + (g < b ? 6 : 0);
    else if (max === g) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;
    hue *= 60;
  }
  return `hsl(${Math.round((hue + degrees + 360) % 360)} ${Math.round(saturation * 100)}% ${Math.round(light * 100)}%)`;
};

const ANGLES = [120, 135, 150, 200, 225, 315];

const decoration = hash => {
  const kind = (hash >> 6) % 4;
  if (kind === 0) {
    return `<circle cx="${20 + (hash % 60)}" cy="${10 + ((hash >> 2) % 30)}" r="${28 + (hash % 14)}" fill="rgba(255,255,255,.10)"/><circle cx="${70 + ((hash >> 4) % 40)}" cy="${60 + ((hash >> 5) % 30)}" r="${22 + (hash % 10)}" fill="rgba(0,0,0,.12)"/>`;
  }
  if (kind === 1) {
    return `<path d="M0 ${50 + (hash % 20)} Q 30 ${30 + ((hash >> 3) % 20)} 60 ${52 + ((hash >> 2) % 14)} T 120 ${44 + (hash % 18)} V 90 H 0 Z" fill="rgba(255,255,255,.12)"/><path d="M0 ${68 + (hash % 10)} Q 40 ${54 + ((hash >> 3) % 12)} 80 ${70 + ((hash >> 2) % 8)} T 120 ${64 + (hash % 10)} V 90 H 0 Z" fill="rgba(0,0,0,.14)"/>`;
  }
  if (kind === 2) {
    return `<g stroke="rgba(255,255,255,.14)" stroke-width="5">${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${-10 + i * 28 + (hash % 10)} 100 L${30 + i * 28 + (hash % 10)} -10"/>`).join("")}</g>`;
  }
  return `<g fill="rgba(255,255,255,.14)">${Array.from({ length: 12 }, (_, i) => `<circle cx="${12 + (i % 4) * 30 + (hash % 6)}" cy="${14 + Math.floor(i / 4) * 30}" r="2.4"/>`).join("")}</g>`;
};

const cache = new Map();

// Renvoie { background, deco, icon } pour un article (thème + titre).
export const newsThumb = (themeId, title) => {
  const key = `${themeId}|${title}`;
  if (cache.has(key)) return cache.get(key);
  const visual = themeVisuals[themeId] || defaultVisual;
  const hash = hashText(title);
  const shift = ((hash >> 3) % 21) - 10;
  const result = {
    background: `linear-gradient(${ANGLES[hash % ANGLES.length]}deg, ${shiftHue(visual.from, shift)}, ${shiftHue(visual.to, shift)})`,
    deco: decoration(hash),
    icon: visual.icon,
  };
  cache.set(key, result);
  return result;
};
