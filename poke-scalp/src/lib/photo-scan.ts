// Image envoyée au scan : seulement ce qu'on voit dans le cadre, en JPEG assez net pour lire le petit numéro.
import { PHOTO_PERSO_MAX_OCTETS } from "./photo";

// Format d'une carte (63 × 88 mm).
export const FORMAT_CARTE = 63 / 88;
const COTE_MAX = 1400;

async function encoder(source: CanvasImageSource, x: number, y: number, largeur: number, hauteur: number): Promise<Blob> {
  const echelle = Math.min(1, COTE_MAX / Math.max(largeur, hauteur));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(largeur * echelle);
  canvas.height = Math.round(hauteur * echelle);
  canvas.getContext("2d")?.drawImage(source, x, y, largeur, hauteur, 0, 0, canvas.width, canvas.height);
  for (const qualite of [0.88, 0.75, 0.6, 0.45]) {
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", qualite));
    if (blob && blob.size <= PHOTO_PERSO_MAX_OCTETS) return blob;
  }
  throw new Error("Photo trop lourde");
}

// Caméra : la vidéo remplit le cadre (object-cover) ; on garde exactement la partie visible.
export function photographier(video: HTMLVideoElement): Promise<Blob> {
  const { videoWidth: l, videoHeight: h } = video;
  const largeur = Math.min(l, h * FORMAT_CARTE);
  const hauteur = Math.min(h, l / FORMAT_CARTE);
  return encoder(video, (l - largeur) / 2, (h - hauteur) / 2, largeur, hauteur);
}

// Photo déjà prise : envoyée entière, juste réduite.
export async function preparerFichier(fichier: File): Promise<Blob> {
  const image = await createImageBitmap(fichier, { imageOrientation: "from-image" });
  try {
    return await encoder(image, 0, 0, image.width, image.height);
  } finally {
    image.close();
  }
}
