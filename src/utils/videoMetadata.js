// Une vidéo de téléphone (MP4 ou MOV) peut contenir la position GPS et le modèle de l'appareil. Ces
// informations sont rangées dans des blocs « udta », « meta » ou « uuid » : on les remplace par des
// blocs vides de même taille, pour ne rien déplacer dans le fichier. L'image et le son ne changent pas.
const PRIVATE_BOXES = new Set(["udta", "meta", "uuid"]);
const CONTAINERS = new Set(["moov", "trak", "mdia"]);

const typeAt = (view, offset) => String.fromCharCode(...[0, 1, 2, 3].map(index => view.getUint8(offset + 4 + index)));

// Taille et en-tête du bloc qui commence à `offset` ; `null` si le fichier n'a pas cette forme.
const readBox = (view, offset, available) => {
  if (offset + 8 > view.byteLength) return null;
  let size = view.getUint32(offset);
  let header = 8;
  if (size === 1) {
    if (offset + 16 > view.byteLength) return null;
    size = view.getUint32(offset + 8) * 2 ** 32 + view.getUint32(offset + 12);
    header = 16;
  } else if (size === 0) {
    size = available;
  }
  return size >= header && size <= available ? { size, header, type: typeAt(view, offset) } : null;
};

const blank = (bytes, offset, box) => {
  bytes.set([0x66, 0x72, 0x65, 0x65], offset + 4); // « free »
  bytes.fill(0, offset + box.header, offset + box.size);
};

const clean = (bytes, view, start, end) => {
  let offset = start;
  while (offset < end) {
    const box = readBox(view, offset, end - offset);
    if (!box) return;
    if (PRIVATE_BOXES.has(box.type)) blank(bytes, offset, box);
    else if (CONTAINERS.has(box.type)) clean(bytes, view, offset + box.header, offset + box.size);
    offset += box.size;
  }
};

// Renvoie la vidéo sans ces informations. Un autre format (WebM…) est renvoyé tel quel.
export const stripVideoMetadata = async file => {
  const parts = [];
  let offset = 0;
  let changed = false;
  let copied = 0;
  while (offset < file.size) {
    const view = new DataView(await file.slice(offset, offset + 16).arrayBuffer());
    const box = readBox(view, 0, file.size - offset);
    if (!box || (offset === 0 && box.type !== "ftyp")) break;
    if (box.type === "moov" || PRIVATE_BOXES.has(box.type)) {
      const bytes = new Uint8Array(await file.slice(offset, offset + box.size).arrayBuffer());
      clean(bytes, new DataView(bytes.buffer), 0, bytes.length);
      parts.push(file.slice(copied, offset), bytes);
      copied = offset + box.size;
      changed = true;
    }
    offset += box.size;
  }
  if (!changed) return file;
  parts.push(file.slice(copied));
  return new File(parts, file.name || "video", { type: file.type });
};
