// Photos des articles : seules les images de TCGdex (cartes) et de TCGplayer (produits scellés) sont acceptées.
// La base vérifie la même règle.
export const PHOTO_URL = /^https:\/\/(assets\.tcgdex\.net|tcgplayer-cdn\.tcgplayer\.com)\//;

export function estPhotoValide(url: string): boolean {
  return PHOTO_URL.test(url) && url.length <= 300;
}

// Photo prise par l'utilisateur : <id_user>/<uuid>.webp (ou .jpg) dans le bucket privé "photos".
export const PHOTO_PERSO = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpg)$/;
// Taille maximale d'une photo : l'avant et le dos partent avec l'opération, dans un même envoi (la limite des
// server actions est de 1 Mo, en-têtes compris).
export const PHOTO_PERSO_MAX_OCTETS = 450 * 1024;

// Noms des photos jointes à l'enregistrement d'une opération (FormData).
export const PHOTO_AVANT = "avant";
export const PHOTO_DOS = "dos";

// Photo proposée dans le catalogue d'une extension.
export type PhotoCatalogue = {
  id: string;
  nom: string;
  // Numéro de la carte dans l'extension (ex. 001), absent pour un produit scellé.
  numero: string | null;
  // Numéro écrit sur la carte, avec le total s'il y est (ex. 121/088). Absent s'il n'est pas sûr.
  imprime?: string;
  url: string;
  // Autre nom de la carte, pour la recherche (nom français d'une carte japonaise, nom anglais d'une carte anglaise).
  alias?: string;
  // Sous-set de l'extension (ex. « Collection Classique »), absent pour les cartes principales.
  sous_set?: string;
  // Rareté en français, absente si elle n'est pas connue.
  rarete?: string;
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
    const texte = normaliser(`${p.nom} ${p.alias ?? ""} ${numero} ${p.sous_set ?? ""}`);
    return mots.every((m) => texte.includes(m));
  });
}

// Nom d'article d'une carte du catalogue (ex. « Dracaufeu ex 199 »), comme on le saisirait.
export function nomDeCarte(photo: Pick<PhotoCatalogue, "nom" | "numero">): string {
  return photo.numero ? `${photo.nom} ${photo.numero}` : photo.nom;
}

// Couleurs des cartes à lettres, dans l'ordre où on les cite (Mew R/G/B du 30ᵉ Anniversaire).
const ORDRE_LETTRES = "RGB";
const rangLettre = (numero: string) => {
  const i = ORDRE_LETTRES.indexOf(numero.toUpperCase());
  return i === -1 ? ORDRE_LETTRES.length : i;
};

// Cartes du set principal « numérotées » avec des lettres (ex. Mew R, G et B) : groupe à part, rangé après
// les sous-sets. Nom du groupe : « Mew R/G/B » si elles portent toutes le même nom, sinon « Cartes spéciales ».
export function separerCartesLettres(cartes: PhotoCatalogue[]): { numerotees: PhotoCatalogue[]; lettres: PhotoCatalogue[] } {
  const estLettre = (c: PhotoCatalogue) => c.numero !== null && /^[a-z]+$/i.test(c.numero);
  const lettres = cartes
    .filter(estLettre)
    .sort((a, b) => rangLettre(a.numero!) - rangLettre(b.numero!) || a.numero!.localeCompare(b.numero!));
  if (lettres.length === 0) return { numerotees: cartes, lettres: [] };
  const noms = new Set(lettres.map((c) => c.nom));
  const sousSet = noms.size === 1 ? `${lettres[0].nom} ${lettres.map((c) => c.numero).join("/")}` : "Cartes spéciales";
  return {
    numerotees: cartes.filter((c) => !estLettre(c)),
    lettres: lettres.map((c) => ({ ...c, sous_set: sousSet })),
  };
}
