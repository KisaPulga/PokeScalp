"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { PlusIcon, SearchIcon, XIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { SetCompletButton } from "@/components/blocs/set-complet-button";
import { SegmentedControl } from "@/components/segmented";
import { usePhotoCatalogue } from "@/hooks/use-photo-catalogue";
import { type PhotoCatalogue, filtrerPhotos, nomDeCarte } from "@/lib/photo";
import { type CarteDuSet, etatDuSet } from "@/lib/set";
import type { LotStock } from "@/lib/stock";
import { SOURCE_BOOSTER } from "@/lib/labels";
import { hrefAvec } from "@/lib/url";
import { cn } from "@/lib/utils";

type Filtre = "toutes" | "possedees" | "manquantes";
const FILTRES = [
  { value: "toutes", label: "Toutes" },
  { value: "possedees", label: "En stock" },
  { value: "manquantes", label: "Manquantes" },
] as const satisfies readonly { value: Filtre; label: string }[];

// Toutes les cartes de l'extension : en gris celles qu'on n'a pas, en couleur celles en stock (Scalp ou Collection).
// Le bouton « + » d'une carte mène au formulaire d'ajout, pré-rempli avec son nom, sa série et sa photo
// (on y saisit le prix et la date, ou on indique qu'elle sort d'un booster).
export function SetView({ cartes, lots, idSerie }: { cartes: PhotoCatalogue[]; lots: LotStock[]; idSerie: string }) {
  const [recherche, setRecherche] = useState("");
  const [filtre, setFiltre] = useState<Filtre>("toutes");
  const etat = useMemo(() => etatDuSet(cartes, lots), [cartes, lots]);
  const manquantes = useMemo(() => etat.cartes.filter((c) => c.quantite === 0).map((c) => c.id), [etat]);
  const visibles = useMemo(() => {
    const trouvees = new Set(filtrerPhotos(etat.cartes, recherche).map((c) => c.id));
    return etat.cartes.filter(
      (c) =>
        trouvees.has(c.id) &&
        (filtre === "toutes" || (filtre === "possedees" ? c.quantite > 0 : c.quantite === 0))
    );
  }, [etat, recherche, filtre]);
  // Cartes principales d'abord, puis chaque sous-set sous son titre, avec sa progression.
  const groupes = useMemo(() => {
    const parSousSet = new Map<string, { cartes: CarteDuSet[]; total: number; possedees: number }>();
    for (const c of etat.cartes) {
      const groupe = parSousSet.get(c.sous_set ?? "") ?? { cartes: [], total: 0, possedees: 0 };
      groupe.total++;
      if (c.quantite > 0) groupe.possedees++;
      if (visibles.includes(c)) groupe.cartes.push(c);
      parSousSet.set(c.sous_set ?? "", groupe);
    }
    return [...parSousSet].filter(([, g]) => g.cartes.length > 0);
  }, [etat, visibles]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
        <Progression libelle="Cartes du set en stock" possedees={etat.possedees} total={cartes.length} />
        <SetCompletButton idSerie={idSerie} manquantes={manquantes} />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <SegmentedControl label="Cartes affichées" options={FILTRES} value={filtre} onChange={setFiltre} />
        <InputGroup className="h-11 md:h-10">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label="Rechercher une carte du set"
            placeholder="Nom ou numéro de la carte"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            maxLength={100}
          />
          {recherche && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-xs" aria-label="Effacer la recherche" onClick={() => setRecherche("")}>
                <XIcon />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
      </div>

      {visibles.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Aucune carte ne correspond.</p>
      ) : (
        <div className="flex flex-col gap-6">
          {groupes.map(([sousSet, groupe]) => (
            <section key={sousSet} aria-label={sousSet || "Cartes de l'extension"} className="flex flex-col gap-3">
              {sousSet && (
                <Progression libelle={sousSet} possedees={groupe.possedees} total={groupe.total} petite />
              )}
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-6">
                {groupe.cartes.map((carte) => (
                  <CarteSet key={carte.id} carte={carte} idSerie={idSerie} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function Progression({
  libelle,
  possedees,
  total,
  petite = false,
}: {
  libelle: string;
  possedees: number;
  total: number;
  petite?: boolean;
}) {
  const pourcentage = total ? Math.round((possedees / total) * 100) : 0;
  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-baseline justify-between gap-2">
        <span className={cn(petite ? "text-sm font-semibold" : "text-sm", "text-muted-foreground")}>{libelle}</span>
        <span className={cn(petite ? "text-sm" : "text-lg", "font-semibold tabular-nums")}>
          {possedees} / {total}
          <span className="ml-2 text-sm font-normal text-muted-foreground">{pourcentage} %</span>
        </span>
      </p>
      <div
        className={cn("overflow-hidden rounded-full bg-muted", petite ? "h-1.5" : "h-2.5")}
        role="progressbar"
        aria-valuenow={pourcentage}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${libelle} : ${possedees} sur ${total}`}
      >
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${pourcentage}%` }} />
      </div>
    </div>
  );
}

function CarteSet({ carte, idSerie }: { carte: CarteDuSet; idSerie: string }) {
  const possedee = carte.quantite > 0;
  const titre = `${carte.nom}${carte.numero ? ` n° ${carte.numero}` : ""}`;
  const photo = usePhotoCatalogue(carte);
  return (
    <li className="flex flex-col gap-1 p-1">
      <span className="relative flex aspect-[245/337] items-center justify-center">
        {photo.url ? (
          <Image
            key={photo.url}
            src={photo.url}
            alt={`${titre} : ${possedee ? `${carte.quantite} en stock` : "manquante"}`}
            width={245}
            height={337}
            unoptimized
            loading="lazy"
            onError={photo.onError}
            className={cn(
              "h-auto max-h-full w-auto max-w-full rounded-[4%] transition duration-200",
              possedee ? "drop-shadow-md" : "opacity-40 grayscale"
            )}
          />
        ) : (
          <span className="flex size-full items-center justify-center rounded-[4%] border border-dashed border-border p-2 text-center text-xs text-muted-foreground">
            {titre}
          </span>
        )}
        {carte.quantite > 1 && (
          <span className="absolute top-1 left-1 rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular-nums">
            ×{carte.quantite}
          </span>
        )}
        <Link
          href={hrefAvec("/operations/nouvelle", {}, {
            type: "achat",
            flux: "collection",
            carte: 1,
            nom: nomDeCarte(carte),
            serie: idSerie,
            image: photo.url ?? undefined,
            // Ajout rapide : carte ouverte d'un booster (prix 0), modifiable dans le formulaire.
            prix: 0,
            source: SOURCE_BOOSTER,
            // Après l'enregistrement : retour à l'onglet Set de l'extension.
            retour: `/blocs/${idSerie}?flux=set`,
          })}
          aria-label={`Ajouter ${titre}`}
          className={cn(buttonVariants({ size: "icon" }), "absolute right-1 bottom-1 rounded-full shadow-md")}
        >
          <PlusIcon />
        </Link>
      </span>
      <span className={cn("truncate text-xs", possedee ? "text-foreground" : "text-muted-foreground")}>
        {carte.numero && <span className="tabular-nums">{carte.numero} · </span>}
        {carte.nom}
      </span>
    </li>
  );
}
