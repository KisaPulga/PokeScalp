"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { SearchIcon, XIcon } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { SegmentedControl } from "@/components/segmented";
import { type PhotoCatalogue, filtrerPhotos } from "@/lib/photo";
import { type CarteDuSet, etatDuSet } from "@/lib/set";
import type { LotStock } from "@/lib/stock";
import { hrefAvec } from "@/lib/url";
import { cn } from "@/lib/utils";

type Filtre = "toutes" | "possedees" | "manquantes";
const FILTRES = [
  { value: "toutes", label: "Toutes" },
  { value: "possedees", label: "En stock" },
  { value: "manquantes", label: "Manquantes" },
] as const satisfies readonly { value: Filtre; label: string }[];

// Toutes les cartes de l'extension : en gris celles qu'on n'a pas, en couleur celles en stock (Scalp ou Collection).
// Une carte mène au formulaire d'achat, pré-rempli avec son nom, sa série et sa photo.
export function SetView({ cartes, lots, idSerie }: { cartes: PhotoCatalogue[]; lots: LotStock[]; idSerie: string }) {
  const [recherche, setRecherche] = useState("");
  const [filtre, setFiltre] = useState<Filtre>("toutes");
  const etat = useMemo(() => etatDuSet(cartes, lots), [cartes, lots]);
  const visibles = useMemo(() => {
    const trouvees = new Set(filtrerPhotos(etat.cartes, recherche).map((c) => c.id));
    return etat.cartes.filter(
      (c) =>
        trouvees.has(c.id) &&
        (filtre === "toutes" || (filtre === "possedees" ? c.quantite > 0 : c.quantite === 0))
    );
  }, [etat, recherche, filtre]);
  // Cartes principales d'abord, puis chaque sous-set sous son titre.
  const groupes = useMemo(() => {
    const parSousSet = new Map<string, CarteDuSet[]>();
    for (const c of visibles) parSousSet.set(c.sous_set ?? "", [...(parSousSet.get(c.sous_set ?? "") ?? []), c]);
    return [...parSousSet];
  }, [visibles]);
  const pourcentage = cartes.length ? Math.round((etat.possedees / cartes.length) * 100) : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-border bg-card p-4">
        <p className="flex items-baseline justify-between gap-2">
          <span className="text-sm text-muted-foreground">Cartes en stock</span>
          <span className="text-lg font-semibold tabular-nums">
            {etat.possedees} / {cartes.length}
          </span>
        </p>
        <div
          className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuenow={pourcentage}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progression du set"
        >
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${pourcentage}%` }} />
        </div>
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
          {groupes.map(([sousSet, cartesDuGroupe]) => (
            <section key={sousSet} aria-label={sousSet || "Cartes de l'extension"} className="flex flex-col gap-2">
              {sousSet && <h2 className="text-sm font-semibold text-muted-foreground">{sousSet}</h2>}
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-6">
              {cartesDuGroupe.map((carte) => {
                const possedee = carte.quantite > 0;
                return (
                  <li key={carte.id}>
                    <Link
                      href={hrefAvec("/operations/nouvelle", {}, {
                        type: "achat",
                        flux: "collection",
                        carte: 1,
                        nom: carte.numero ? `${carte.nom} ${carte.numero}` : carte.nom,
                        serie: idSerie,
                        image: carte.url,
                      })}
                      aria-label={`${carte.nom}${carte.numero ? ` n° ${carte.numero}` : ""} : ${possedee ? `${carte.quantite} en stock` : "manquante"}, ajouter un achat`}
                      className="group flex flex-col gap-1 rounded-lg p-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <span className="relative flex aspect-[245/337] items-center justify-center">
                        <Image
                          src={carte.url}
                          alt=""
                          width={245}
                          height={337}
                          unoptimized
                          loading="lazy"
                          className={cn(
                            "h-auto max-h-full w-auto max-w-full rounded-[4%] transition duration-200",
                            possedee
                              ? "drop-shadow-md"
                              : "opacity-40 grayscale group-hover:opacity-70 group-focus-visible:opacity-70"
                          )}
                        />
                        {carte.quantite > 1 && (
                          <span className="absolute top-1 right-1 rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular-nums">
                            ×{carte.quantite}
                          </span>
                        )}
                      </span>
                      <span className={cn("truncate text-xs", possedee ? "text-foreground" : "text-muted-foreground")}>
                        {carte.numero && <span className="tabular-nums">{carte.numero} · </span>}
                        {carte.nom}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
