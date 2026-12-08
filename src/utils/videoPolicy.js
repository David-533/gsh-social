// Limite de durée des vidéos (1 minute) : garde les envois légers et le quota Cloudinary durable.
export const VIDEO_MAX_SECONDS = 60;
export const VIDEO_TOO_LONG_MESSAGE = "Ta vidéo dépasse 1 minute. Choisis-en une plus courte (1 minute maximum).";

// Une durée inconnue (NaN, Infinity, négative) est refusée : on ne peut pas garantir la limite.
export const isVideoDurationAllowed = seconds =>
  Number.isFinite(seconds) && seconds >= 0 && seconds <= VIDEO_MAX_SECONDS + 0.5;

// Lit la durée d'une vidéo avant l'envoi (dans le navigateur, sans la téléverser).
export const readVideoDuration = file => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  const cleanup = () => { URL.revokeObjectURL(url); video.removeAttribute("src"); video.load(); };
  video.preload = "metadata";
  video.onloadedmetadata = () => { const seconds = video.duration; cleanup(); resolve(seconds); };
  video.onerror = () => { cleanup(); reject(new Error("video-unreadable")); };
  video.src = url;
});

// Vrai si la vidéo respecte la limite ; faux si elle est trop longue ou illisible.
export const checkVideoFile = async file => {
  try {
    return isVideoDurationAllowed(await readVideoDuration(file));
  } catch {
    return false;
  }
};
