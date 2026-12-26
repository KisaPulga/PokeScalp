import "server-only";
import noms from "./noms-pokemon.json";

// Noms anglais -> français des Pokémon (seulement ceux qui changent), d'après PokéAPI.
const cle = (texte: string) => texte.toLowerCase().replace(/’/g, "'");
const FRANCAIS = new Map(Object.entries(noms).map(([en, fr]) => [cle(en), fr]));

// Pokémon cités dans le nom anglais d'une carte, en français (« Charizard ex » -> « Dracaufeu »), null si aucun ne
// change de nom. Un nom fait un ou deux mots (Mr. Mime, Iron Valiant).
export function nomFrancais(nomAnglais: string): string | null {
  const mots = cle(nomAnglais).split(/[\s()&]+/).filter(Boolean);
  const trouves = mots.flatMap((mot, i) => [FRANCAIS.get(`${mot} ${mots[i + 1] ?? ""}`), FRANCAIS.get(mot)].filter((n) => n !== undefined));
  return trouves.length > 0 ? trouves.join(" ") : null;
}
