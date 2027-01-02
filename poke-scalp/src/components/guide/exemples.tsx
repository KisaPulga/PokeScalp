"use client";

import type { ReactNode } from "react";
import { DuelVue } from "@/components/amis/duel-vue";
import { CarteSet } from "@/components/blocs/carte-set";
import { DepensesCard } from "@/components/dashboard/depenses-card";
import { ChoixType } from "@/components/operations/choix-type";
import { EnteteEtape } from "@/components/operations/etapes";
import { Resultat } from "@/components/scan/prix-rapide";
import { Scanner } from "@/components/scan/scanner";
import { SegmentedControl } from "@/components/segmented";
import { LigneTuile } from "@/components/stock/ligne-tuile";
import { PrixMarche } from "@/components/stock/prix-marche";
import type { Cote } from "@/lib/cote";
import { FLUX_LABEL, TYPE_LABEL } from "@/lib/labels";
import { type LigneStock, type LotStock, grouperStock } from "@/lib/stock";
import type { Duel, StatsPeriode } from "@/schemas/ami.schema";

// Exemples du guide : les vrais composants de l'app, avec des articles inventés. Ils suivent donc l'interface.
// Ils ne se touchent pas (inert) : rien n'est enregistré, et la légende dit la même chose aux lecteurs d'écran.
function Exemple({ legende, children }: { legende: string; children: ReactNode }) {
  return (
    <figure className="flex flex-col gap-3 rounded-xl border border-dashed border-border bg-background p-3 text-foreground">
      <figcaption className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="rounded-full bg-primary/15 px-2 py-0.5 font-semibold text-primary">Exemple</span>
        {legende}
      </figcaption>
      <div inert className="select-none">
        {children}
      </div>
    </figure>
  );
}

// Ce que montre chaque ligne d'un exemple, dans le même ordre.
function Legende({ lignes }: { lignes: [string, string][] }) {
  return (
    <dl className="flex flex-col justify-end gap-2 text-xs">
      {lignes.map(([nom, sens]) => (
        <div key={nom}>
          <dt className="font-medium">{nom}</dt>
          <dd className="text-muted-foreground">{sens}</dd>
        </div>
      ))}
    </dl>
  );
}

const RIEN = () => undefined;
const SANS_INFO = Promise.resolve({});
const photo = (numero: string) => `https://assets.tcgdex.net/fr/sv/sv03.5/${numero}/low.webp`;

const cote = (prix: number, autres: Partial<Cote> = {}): Cote => ({
  prix,
  prix_fr: prix,
  prix_fr_date: "2026-12-20",
  tendance: null,
  tendance_date: null,
  ebay_fr: null,
  ebay_fr_date: null,
  ebay_fr_ventes: null,
  estimation: null,
  estimation_date: null,
  ...autres,
});

const CARTE: LotStock = {
  id_operation: "exemple",
  flux: "collection",
  id_produit: "exemple",
  produit_nom: "Carte",
  nom_libre: "Dracaufeu-ex 199",
  type_libelle: "Carte",
  sous_type_libelle: null,
  id_gradation: null,
  gradation_libelle: null,
  note_gradation: null,
  label_gradation: null,
  id_serie: "exemple",
  serie_libelle: "Pokémon 151",
  langue: "fr",
  image_url: photo("199"),
  image_dos: null,
  image_catalogue: photo("199"),
  source_libelle: "Vinted",
  date_operation: "2026-12-19",
  quantite_restante: 1,
  afficher: true,
  quantite_vendue: 0,
  quantite_ouverte: 0,
  ouvrable: false,
  prix_unitaire: 150,
  booster: null,
  tiree: false,
  id_ouverture: null,
  cote: cote(180, { tendance: 195, tendance_date: "2026-12-20", ebay_fr: 185, ebay_fr_date: "2026-12-20", ebay_fr_ventes: 4 }),
  prix_vise: null,
};
const COFFRET: LotStock = {
  ...CARTE,
  flux: "scalp",
  id_produit: "exemple-bundle",
  produit_nom: "Bundle Pokémon 151",
  nom_libre: null,
  type_libelle: "Scellé",
  sous_type_libelle: "Coffret",
  image_url: "https://tcgplayer-cdn.tcgplayer.com/product/502000_400w.jpg",
  image_catalogue: null,
  quantite_restante: 2,
  prix_unitaire: 30,
  cote: cote(45),
};
const ligneDe = (lot: LotStock): LigneStock => grouperStock([lot]).lignes[0];

// Petit téléphone : l'un sous l'autre, une vraie tuile ne tient pas dans une moitié du guide.
const COTE_A_COTE = "grid grid-cols-1 gap-3 min-[375px]:grid-cols-2";

function Tuile({ lot }: { lot: LotStock }) {
  return (
    <ul className="grid grid-cols-1">
      <LigneTuile ligne={ligneDe(lot)} infos={SANS_INFO} avecFlux onToucher={RIEN} />
    </ul>
  );
}

const option = <V extends string>(value: V, label: string) => ({ value, label });
export function ExempleAjout() {
  return (
    <Exemple legende="L'écran qui s'ouvre avec +">
      <div className="flex flex-col gap-4">
        <EnteteEtape etape={0} titre="Qu'est-ce que tu ajoutes ?" />
        <SegmentedControl
          label="Type d'opération"
          options={[option("achat", TYPE_LABEL.achat), option("vente", TYPE_LABEL.vente)]}
          value="achat"
          onChange={RIEN}
          className="sm:w-full"
        />
        <SegmentedControl
          label="Flux"
          options={[option("scalp", FLUX_LABEL.scalp), option("collection", FLUX_LABEL.collection)]}
          value="scalp"
          onChange={RIEN}
          className="sm:w-full"
        />
        <Scanner onCarte={RIEN} />
        <ChoixType
          types={["Carte", "Scellé", "Booster", "Autre"].map((libelle) => ({ id_type_item: libelle, libelle }))}
          choisi=""
          onChoisir={RIEN}
        />
      </div>
    </Exemple>
  );
}

export function ExempleStock() {
  return (
    <Exemple legende="Un article de ton stock">
      <div className={COTE_A_COTE}>
        <Tuile lot={COFFRET} />
        <Legende
          lignes={[
            ["60,00 €", "ton prix d'achat"],
            ["90,00 €", "le prix du marché"],
            ["2 articles", "ce qu'il te reste"],
          ]}
        />
      </div>
    </Exemple>
  );
}

const TIREE: LotStock = {
  ...CARTE,
  nom_libre: "Pikachu 025",
  image_url: photo("025"),
  image_catalogue: photo("025"),
  source_libelle: "Booster ouvert",
  prix_unitaire: 0,
  booster: { prix: 7, total: 700, cartes: 100 },
  tiree: true,
  cote: cote(1.5),
};
export function ExempleTiree() {
  return (
    <Exemple legende="Achetée, puis tirée d'un booster">
      <div className={COTE_A_COTE}>
        <Tuile lot={CARTE} />
        <Tuile lot={TIREE} />
      </div>
    </Exemple>
  );
}

export function ExemplePrix() {
  return (
    <Exemple legende="Touche un article : ses prix s'affichent">
      <div className={COTE_A_COTE}>
        <Tuile lot={CARTE} />
        <PrixMarche ligne={ligneDe(CARTE)} />
      </div>
    </Exemple>
  );
}

export function ExemplePrixVise() {
  return (
    <Exemple legende="Pas encore atteint, puis atteint">
      <div className={COTE_A_COTE}>
        <Tuile lot={{ ...CARTE, prix_vise: 200 }} />
        <Tuile lot={{ ...CARTE, prix_vise: 200, cote: cote(205) }} />
      </div>
    </Exemple>
  );
}

const SET = [
  { numero: "199", nom: "Dracaufeu-ex", lots: [CARTE] },
  { numero: "200", nom: "Tortank-ex", lots: [] },
  { numero: "202", nom: "Électhor-ex", lots: [] },
];
export function ExempleSet() {
  return (
    <Exemple legende="En couleur : tu l'as. En gris : il te la manque.">
      <ul className="grid grid-cols-2 gap-2 max-[374px]:*:last:hidden min-[375px]:grid-cols-3">
        {SET.map(({ numero, nom, lots }) => (
          <CarteSet
            key={numero}
            carte={{ id: numero, numero, nom, url: photo(numero), quantite: lots.length, lots }}
            idSerie="exemple"
            onAchetee={RIEN}
            onDetail={RIEN}
          />
        ))}
      </ul>
    </Exemple>
  );
}

export function ExempleDashboard() {
  return (
    <Exemple legende="Où est passé l'argent dépensé">
      <div className="grid grid-cols-2 lg:grid-cols-3">
        <DepensesCard depenses={100} nbAchats={8} repartition={{ vendu: 40, ouvert: 25, restant: 35 }} benefice={15} />
      </div>
    </Exemple>
  );
}

export function ExemplePrixRapide() {
  return (
    <Exemple legende="Ce qui s'affiche après le scan">
      <Resultat
        carte={{
          photo: { id: "sv03.5-199", nom: "Dracaufeu-ex", numero: "199", url: photo("199") },
          id_serie: "exemple",
          serie_nom: "Pokémon 151",
          langue: "fr",
          prix: 195,
        }}
        retour="/guide"
        onAjouter={RIEN}
      />
    </Exemple>
  );
}

const periodes = (stats: StatsPeriode) => ({ mois: stats, annee: stats, tout: stats });
const DUEL: Duel = {
  moi: {
    pseudo: "Toi",
    collection: 1450,
    periodes: periodes({ benefice: 640, marge: 0.38, vendus: 24, meilleure: { nom: "Dracaufeu-ex 199", gain: 95 } }),
  },
  ami: {
    pseudo: "Sacha",
    collection: 1120,
    periodes: periodes({ benefice: 820, marge: 0.31, vendus: 19, meilleure: { nom: "Bundle Pokémon 151", gain: 60 } }),
  },
};
export function ExempleDuel() {
  return (
    <Exemple legende="Un duel contre un ami">
      {/* Petit téléphone : le duel est réduit, il a moins de place que sur sa page. */}
      <div className="max-[374px]:[zoom:0.75]">
        <DuelVue duel={DUEL} />
      </div>
    </Exemple>
  );
}
