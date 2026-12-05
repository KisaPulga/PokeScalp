// Photos des articles : seules les images de TCGdex (cartes) et de TCGplayer (produits scellés) sont acceptées.
// La base vérifie la même règle.
export const PHOTO_URL = /^https:\/\/(assets\.tcgdex\.net|tcgplayer-cdn\.tcgplayer\.com)\//;

export function estPhotoValide(url: string): boolean {
  return PHOTO_URL.test(url) && url.length <= 300;
}

// Photo prise par l'utilisateur : <id_user>/<uuid>.webp (ou .jpg) dans le bucket privé "photos".
export const PHOTO_PERSO = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpg)$/;
// Taille maximale envoyée au serveur (la limite des server actions est de 1 Mo, en-têtes compris).
export const PHOTO_PERSO_MAX_OCTETS = 900 * 1024;

// Photo proposée dans le catalogue d'une extension.
export type PhotoCatalogue = {
  id: string;
  nom: string;
  // Numéro de la carte dans l'extension (ex. 001), absent pour un produit scellé.
  numero: string | null;
  url: string;
  // Sous-set de l'extension (ex. « Collection Classique »), absent pour les cartes principales.
  sous_set?: string;
  // Photo TCGplayer à utiliser si celle de TCGdex ne se charge pas.
  secours?: string;
};

// Cartes : catalogue des cartes de l'extension ; sinon : produits scellés (ETB, bundles, coffrets...).
export type GenrePhoto = "carte" | "scelle";

function normaliser(texte: string): string {
  return texte.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

// Filtre par mots : "dracaufeu 199" trouve "Dracaufeu ex" n° 199.
export function filtrerPhotos(photos: PhotoCatalogue[], recherche: string): PhotoCatalogue[] {
  const mots = normaliser(recherche).split(/\s+/).filter(Boolean);
  if (mots.length === 0) return photos;
  return photos.filter((p) => {
    // Le numéro est aussi cherchable sans ses zéros (001 -> 1).
    const numero = p.numero ? `${p.numero} ${p.numero.replace(/^0+(?=\d)/, "")}` : "";
    const texte = normaliser(`${p.nom} ${numero} ${p.sous_set ?? ""}`);
    return mots.every((m) => texte.includes(m));
  });
}

// Nom d'article d'une carte du catalogue (ex. « Dracaufeu ex 199 »), comme on le saisirait.
export function nomDeCarte(photo: Pick<PhotoCatalogue, "nom" | "numero">): string {
  return photo.numero ? `${photo.nom} ${photo.numero}` : photo.nom;
}
