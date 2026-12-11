import { compressImage } from "../utils/imageCompression";
import { stripVideoMetadata } from "../utils/videoMetadata";

const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

// Envoie un fichier (ou une image en « data URL ») à Cloudinary et renvoie son lien https.
export const uploadToCloudinary = async (file, resourceType) => {
  if (!cloudName || !uploadPreset) throw new Error("cloudinary-not-configured");
  const body = new FormData();
  body.append("file", file);
  body.append("upload_preset", uploadPreset);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`, { method: "POST", body });
  if (!response.ok) throw new Error("cloudinary-upload-failed");
  const result = await response.json();
  return result.secure_url;
};

// La position GPS et les informations du téléphone sont retirées avant l’envoi.
export const uploadVideo = async file => uploadToCloudinary(await stripVideoMetadata(file), "video");

// Photo : envoyée à Cloudinary, qui la sert à la bonne taille et dans le format le plus léger
// (f_auto, q_auto), bien plus nette que la même image stockée dans Firestore. Si Cloudinary est
// indisponible ou mal réglé, la photo est réduite puis enregistrée telle quelle (data URL) avec les
// réglages `fallback`, comme avant.
export const uploadPhoto = async (file, fallback) => {
  try {
    const source = await compressImage(file, 2560, 4000000, 0.9);
    const url = await uploadToCloudinary(source, "image");
    return url.replace("/upload/", "/upload/f_auto,q_auto:best,w_2000,c_limit/");
  } catch (error) {
    console.warn("Photo enregistrée sans Cloudinary (indisponible)", error);
    return compressImage(file, fallback.maxSide, fallback.maxLength, fallback.quality);
  }
};

// Version légère d'une photo Cloudinary pour les vignettes ; les autres liens restent inchangés.
export const photoThumbnail = (url, width = 720) => url.includes("/upload/f_auto,q_auto:best,w_2000,c_limit/")
  ? url.replace("w_2000", `w_${width}`)
  : url;
