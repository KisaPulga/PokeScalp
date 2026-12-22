import "server-only";
import { PHOTO_PERSO_MAX_OCTETS } from "@/lib/photo";
import { BusinessError } from "../error";
import { photoRepository } from "../repositories/photo.repository";

// Formats acceptés (le navigateur compresse la photo en WebP, ou en JPEG si WebP n'est pas disponible).
const EXTENSIONS = { "image/webp": "webp", "image/jpeg": "jpg" } as const;
type Extension = (typeof EXTENSIONS)[keyof typeof EXTENSIONS];

// Durée de validité des liens d'affichage (le bucket est privé).
const DUREE_LIEN_SECONDES = 6 * 60 * 60;

// Le contenu doit vraiment être une image du format annoncé (pas un autre fichier renommé).
function signatureValide(debut: Uint8Array, extension: Extension): boolean {
  const texte = (de: number, a: number) => String.fromCharCode(...debut.slice(de, a));
  if (extension === "jpg") return debut[0] === 0xff && debut[1] === 0xd8 && debut[2] === 0xff;
  return texte(0, 4) === "RIFF" && texte(8, 12) === "WEBP";
}

export const photoPersoService = {
  // Enregistre la photo dans le dossier de l'utilisateur et renvoie son chemin.
  async deposer(idUser: string, fichier: File): Promise<string> {
    const extension = EXTENSIONS[fichier.type as keyof typeof EXTENSIONS];
    if (!extension) throw new BusinessError("Format de photo non pris en charge");
    if (fichier.size === 0 || fichier.size > PHOTO_PERSO_MAX_OCTETS) throw new BusinessError("Photo trop lourde");
    const debut = new Uint8Array(await fichier.slice(0, 12).arrayBuffer());
    if (!signatureValide(debut, extension)) throw new BusinessError("Ce fichier n'est pas une photo valide");

    const chemin = `${idUser}/${crypto.randomUUID()}.${extension}`;
    const { error } = await photoRepository.deposer(chemin, fichier, fichier.type);
    if (error) {
      console.error("Dépôt de photo impossible", error);
      throw new BusinessError("La photo n'a pas pu être enregistrée, réessaie.");
    }
    return chemin;
  },

  // Liens d'affichage temporaires (chemin -> URL signée). Une erreur ne bloque pas la page.
  async liens(chemins: (string | null)[]): Promise<Map<string, string>> {
    const uniques = [...new Set(chemins.filter((c): c is string => !!c))];
    if (uniques.length === 0) return new Map();
    const { data, error } = await photoRepository.liensSignes(uniques, DUREE_LIEN_SECONDES);
    if (error) {
      console.error("Liens de photos indisponibles", error);
      return new Map();
    }
    return new Map(data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [])));
  },

  // Supprime des photos devenues inutiles (une erreur est seulement journalisée).
  async supprimer(chemins: string[]): Promise<void> {
    const { error } = await photoRepository.supprimer(chemins);
    if (error) console.error("Suppression de photo impossible", error);
  },
};
