const blobToImage = blob => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(blob);
  const image = new Image();
  image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
  image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("image-invalid")); };
  image.src = url;
});

// Pour rentrer dans maxLength, on baisse d'abord un peu la qualité JPEG en gardant la résolution,
// et on ne réduit la taille de l'image qu'en dernier recours : c'est ce qui garde une photo nette.
export const compressImage = async (blob, maxSide, maxLength, initialQuality = 0.82) => {
  const image = await blobToImage(blob);
  const qualities = [0, 0.06, 0.12, 0.18, 0.24].map(drop => Math.max(0.55, initialQuality - drop));
  let side = maxSide;
  for (let sizeStep = 0; sizeStep < 8; sizeStep += 1) {
    const ratio = Math.min(1, side / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * ratio));
    canvas.height = Math.max(1, Math.round(image.height * ratio));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("image-compression-failed");
    context.imageSmoothingQuality = "high";
    // Fond blanc : sans lui, les zones transparentes d'un PNG deviennent noires en JPEG.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of qualities) {
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      if (dataUrl.length <= maxLength) return dataUrl;
    }
    side *= 0.85;
  }
  throw new Error("image-too-large");
};