// Photo TCGplayer d'une carte TCGdex sans image (fonction pure) : les sous-sets récents (Collection Classique,
// Galerie de Dresseurs…) ont leurs noms sur TCGdex mais leurs photos seulement sur TCGplayer.

export type CarteSansImage = { nomAnglais: string; numero: string };
export type CarteTcgplayer = { nom: string; numero: string | null; url: string };

// « 001 » ou « 001/165 » -> « 1 ».
function numeroCourt(numero: string | null): string {
  return (numero ?? "").split("/")[0].replace(/^0+(?=\d)/, "").toLowerCase();
}

// « Mewtwo ex - 157/128 » -> mewtwoex, « Darkrai & Cresselia Legend (Top) » -> darkraiandcresselialegend.
export function cleNom(nom: string): string {
  return nom
    .replace(/\s+-\s+[^-]*$/, "")
    .replace(/\s*\(.*?\)/g, "")
    .replace(/&/g, "and")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

// Associe chaque carte à une photo TCGplayer, chaque photo servant une seule fois, dans l'ordre :
// d'abord le même nom anglais et le même numéro, puis le même nom (les sous-sets gardent souvent le numéro
// d'origine de la carte), puis un nom TCGplayer qui le prolonge (« Palkia » -> « Palkia LV.X »,
// « Umbreon ☆ » -> « Umbreon Star »). Renvoie l'URL trouvée pour chaque carte (null sinon).
export function imagesTcgplayer(cartes: CarteSansImage[], produits: CarteTcgplayer[]): (string | null)[] {
  const restants = produits.map((p) => ({ cle: cleNom(p.nom), numero: numeroCourt(p.numero), url: p.url, pris: false }));
  const resultat: (string | null)[] = cartes.map(() => null);
  const cles = cartes.map((c) => cleNom(c.nomAnglais));
  const passes = [
    (p: (typeof restants)[number], cle: string, i: number) => p.cle === cle && p.numero === numeroCourt(cartes[i].numero),
    (p: (typeof restants)[number], cle: string) => p.cle === cle,
    (p: (typeof restants)[number], cle: string) => p.cle.startsWith(cle),
  ];
  for (const passe of passes) {
    cles.forEach((cle, i) => {
      if (resultat[i] !== null || !cle) return;
      const trouve = restants.find((p) => !p.pris && passe(p, cle, i));
      if (trouve) {
        trouve.pris = true;
        resultat[i] = trouve.url;
      }
    });
  }
  return resultat;
}
