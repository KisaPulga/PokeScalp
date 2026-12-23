// Compression d'une photo dans le navigateur avant l'envoi (une photo de téléphone fait souvent 3 à 8 Mo).
import { PHOTO_PERSO_MAX_OCTETS } from "./photo";

// Côtés maximum essayés, du plus net au plus léger. L'app affiche les photos sur 176 px de haut au plus (528 px réels
// sur un écran de téléphone) : 1000 px gardent une marge confortable, sans remplir le stockage.
const COTES = [1000, 800, 600];

function encoder(canvas: HTMLCanvasElement, type: string, qualite: number): Promise<Blob | null> {
  // Un navigateur qui ne sait pas produire ce format renvoie du PNG : on l'écarte.
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b && b.type === type ? b : null), type, qualite));
}

// Redimensionne et encode en WebP (ou JPEG si WebP n'est pas disponible) sous la taille maximale.
export async function compresserPhoto(fichier: File): Promise<Blob> {
  const image = await createImageBitmap(fichier, { imageOrientation: "from-image" });
  try {
    for (const cote of COTES) {
      const echelle = Math.min(1, cote / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * echelle);
      canvas.height = Math.round(image.height * echelle);
      const contexte = canvas.getContext("2d");
      if (!contexte) break;
      contexte.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = (await encoder(canvas, "image/webp", 0.8)) ?? (await encoder(canvas, "image/jpeg", 0.8));
      if (blob && blob.size <= PHOTO_PERSO_MAX_OCTETS) return blob;
    }
  } finally {
    image.close();
  }
  throw new Error("Photo trop lourde");
}

// Contenu de la photo sous forme d'adresse data:, pour l'afficher avant son envoi.
export function lireEnUrl(photo: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader();
    lecteur.onload = () => resolve(lecteur.result as string);
    lecteur.onerror = () => reject(lecteur.error);
    lecteur.readAsDataURL(photo);
  });
}
