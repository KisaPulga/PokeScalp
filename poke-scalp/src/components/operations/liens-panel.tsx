"use client";

import { useEffect, useState } from "react";
import { Loader2Icon, MinusIcon, PlusIcon, WandSparklesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { type AchatDisponible, type Lien, beneficeVente, coutLie, proposerFifo, totalLie } from "@/lib/fifo";
import { formatDate, formatEuro, formatEuroSigne, pluriel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getAchatsDisponiblesAction } from "@/server/actions/operation.action";
import type { LabelGradation } from "@/lib/gradation";
import type { Langue } from "@/lib/langue";
import type { Enums } from "@/types/database.types";

type Criteres = {
  flux: Enums<"flux_operation">;
  id_produit: string;
  nom_libre: string;
  // Carte : société de gradation ("" = loose).
  id_gradation: string;
  note_gradation: number | null;
  label_gradation: LabelGradation | null;
  langue: Langue;
  // Série de la vente ("" = aucune).
  id_serie: string;
  date_operation: string;
  id_vente?: string;
};

type Chargement = { key: string; achats: AchatDisponible[] } | { key: string; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Garde uniquement les liens encore possibles avec la liste d'achats donnée.
function ajusterLiens(liens: Lien[], achats: AchatDisponible[]): Lien[] {
  const dispo = new Map(achats.map((a) => [a.id_operation, a.disponible]));
  return liens.flatMap((l) => {
    const max = dispo.get(l.id_operation_achat) ?? 0;
    const quantite = Math.min(l.quantite, max);
    return quantite > 0 ? [{ ...l, quantite }] : [];
  });
}

// Carte de booster : son prix calculé, pour info. Gradée : la gradation est payée, elle compte dans le bénéfice.
function coutAchat({ prix_unitaire: paye, part_booster: part, quantite, disponible }: AchatDisponible): string {
  const prix =
    part === null
      ? `Coût : ${formatEuro(paye)}`
      : paye > 0
        ? `Gradation : ${formatEuro(paye)} · prix calculé de la carte : ${formatEuro(part)}`
        : `Prix calculé : ${formatEuro(part)}`;
  return quantite === 1 ? prix : `${prix} l'unité · ${disponible} en stock`;
}

// Garde les premiers liens, jusqu'à la quantité vendue.
function limiterLiens(liens: Lien[], quantite: number): Lien[] {
  let reste = quantite;
  return liens.flatMap((l) => {
    const pris = Math.min(l.quantite, reste);
    reste -= pris;
    return pris > 0 ? [{ ...l, quantite: pris }] : [];
  });
}

function memesLiens(a: Lien[], b: Lien[]): boolean {
  return a.length === b.length && a.every((l, i) => l.id_operation_achat === b[i].id_operation_achat && l.quantite === b[i].quantite);
}

// Achats que la vente consomme : proposition FIFO automatique, modifiable à la main.
export function LiensPanel({
  criteres,
  nomLibreRequis,
  gradationManquante,
  quantite,
  prixUnitaire,
  liens,
  onChange,
  error,
  initialementManuel,
  obligatoire = false,
  bloque = false,
}: {
  criteres: Criteres;
  nomLibreRequis: boolean;
  // Carte gradée dont la société n'est pas encore choisie.
  gradationManquante: boolean;
  quantite: number;
  prixUnitaire: number;
  liens: Lien[];
  onChange: (liens: Lien[]) => void;
  error?: string;
  // En modification, on garde les liens enregistrés au lieu de reproposer le FIFO.
  initialementManuel: boolean;
  // « Vendre » depuis un article du stock : tout ce qui est vendu doit être lié à un achat.
  obligatoire?: boolean;
  // Enregistrement refusé parce qu'il manque un lien : le message passe en rouge.
  bloque?: boolean;
}) {
  const [manuel, setManuel] = useState(initialementManuel);
  const [chargement, setChargement] = useState<Chargement | null>(null);

  const nomLibre = useDebouncedValue(criteres.nom_libre.trim());
  const pret =
    UUID.test(criteres.id_produit) &&
    DATE.test(criteres.date_operation) &&
    (!nomLibreRequis || nomLibre !== "") &&
    !gradationManquante;
  const key = JSON.stringify({ ...criteres, nom_libre: nomLibre });

  useEffect(() => {
    if (!pret) return;
    let annule = false;
    getAchatsDisponiblesAction({ ...criteres, nom_libre: nomLibre })
      .then((res) => {
        if (annule) return;
        setChargement(res.ok ? { key, achats: res.data } : { key, error: res.error });
      })
      .catch(() => {
        if (!annule) setChargement({ key, error: "Impossible de charger les achats disponibles." });
      });
    return () => {
      annule = true;
    };
    // `key` résume tous les critères de recherche.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, pret]);

  const courant = pret && chargement?.key === key ? chargement : null;
  const achats = courant && "achats" in courant ? courant.achats : null;
  const quantiteValide = Number.isInteger(quantite) && quantite > 0 ? quantite : 0;

  // Met les liens à jour quand les achats disponibles ou la quantité changent.
  useEffect(() => {
    if (!achats) return;
    const possibles = manuel ? ajusterLiens(liens, achats) : proposerFifo(achats, quantiteValide);
    const voulus = obligatoire && quantiteValide > 0 ? limiterLiens(possibles, quantiteValide) : possibles;
    if (!memesLiens(voulus, liens)) onChange(voulus);
  }, [achats, quantiteValide, manuel, obligatoire, liens, onChange]);

  const lie = totalLie(liens);

  const changerQuantite = (achat: AchatDisponible, voulue: number) => {
    const n = Math.max(0, Math.min(achat.disponible, voulue));
    // Un seul article vendu : choisir un achat remplace celui d'avant.
    const autres = quantiteValide === 1 && n > 0 ? [] : liens.filter((l) => l.id_operation_achat !== achat.id_operation);
    const suivants = n > 0 ? [...autres, { id_operation_achat: achat.id_operation, quantite: n }] : autres;
    // Ordre des achats conservé (du plus ancien au plus récent).
    const ordre = new Map((achats ?? []).map((a, i) => [a.id_operation, i]));
    suivants.sort((a, b) => (ordre.get(a.id_operation_achat) ?? 0) - (ordre.get(b.id_operation_achat) ?? 0));
    setManuel(true);
    onChange(suivants);
  };

  const stock = achats?.reduce((sum, a) => sum + a.disponible, 0) ?? 0;
  const sansAchat = Math.max(0, quantiteValide - lie);
  const cout = achats ? coutLie(liens, achats) : 0;
  // Un seul achat possible : rien à choisir, on montre seulement quand et à quel prix il a été fait.
  const fixe = obligatoire && achats?.length === 1;
  const benefice = Number.isFinite(prixUnitaire) ? beneficeVente(prixUnitaire, quantiteValide, cout) : null;

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-card/50 p-4" aria-labelledby="liens-titre">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="liens-titre" className="font-medium">
            {fixe ? "Ton achat" : "Achats liés"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {achats ? `Stock disponible : ${pluriel(stock, "article")}` : "Le bénéfice se calcule sur ces achats."}
          </p>
        </div>
        {achats && achats.length > 0 && manuel && !fixe && (
          <Button type="button" variant="outline" size="sm" onClick={() => setManuel(false)}>
            <WandSparklesIcon />
            Choix auto
          </Button>
        )}
      </div>

      {!pret && (
        <p className="text-sm text-muted-foreground">
          {!UUID.test(criteres.id_produit)
            ? "Choisis un produit et une date pour voir les achats disponibles."
            : nomLibreRequis && nomLibre === ""
              ? `Indique le nom de ${criteres.flux === "random" ? "l'objet" : "la carte"} pour voir les achats correspondants.`
              : gradationManquante
                ? "Choisis la société et la note pour voir les achats correspondants."
                : "Choisis une date pour voir les achats disponibles."}
        </p>
      )}
      {pret && !courant && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2Icon className="size-4 animate-spin" /> Recherche des achats…
        </p>
      )}
      {courant && "error" in courant && <p className="text-sm text-destructive">{courant.error}</p>}
      {achats && achats.length === 0 && (
        <p className={cn("text-sm text-muted-foreground", bloque && "text-destructive")}>
          {obligatoire
            ? "Tu n'avais pas encore cet article à cette date : change la date de la vente."
            : `Aucun achat en stock pour ${criteres.flux === "random" ? "cet objet" : "ce produit"} à cette date : la vente sera enregistrée sans achat associé.`}
        </p>
      )}

      {achats && achats.length > 0 && (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
          {achats.map((achat) => {
            const valeur = liens.find((l) => l.id_operation_achat === achat.id_operation)?.quantite ?? 0;
            const complet = lie >= quantiteValide;
            const id = `lien-${achat.id_operation}`;
            // Un seul article possible sur cet achat : un interrupteur suffit. Sinon, − et +.
            const interrupteur = valeur <= 1 && (achat.disponible === 1 || quantiteValide <= 1);
            return (
              <li key={achat.id_operation} className="flex items-center gap-3 px-3 py-2.5">
                <span id={id} className="min-w-0 flex-1 text-sm">
                  <span className="font-medium">{formatDate(achat.date_operation)}</span>
                  <span className="text-muted-foreground"> · {achat.source_libelle}</span>
                  <span className="block text-xs text-muted-foreground">
                    {coutAchat(achat)}
                  </span>
                  {achat.part_booster !== null && (
                    <span className="block text-xs text-muted-foreground">{achat.prix_unitaire > 0 ? "Prix de la carte déjà compté dans tes coffrets ouverts" : "Déjà compté dans tes coffrets ouverts"}</span>
                  )}
                </span>
                {fixe ? null : interrupteur ? (
                  <Switch
                    aria-labelledby={id}
                    checked={valeur > 0}
                    // Vente depuis un article : on change d'achat en allumant un autre, jamais en éteignant celui-ci.
                    readOnly={obligatoire && valeur > 0 && quantiteValide === 1}
                    // Rien à vendre, ou assez d'achats liés : il faut d'abord en éteindre un.
                    disabled={valeur === 0 && (quantiteValide === 0 || (complet && quantiteValide > 1))}
                    onCheckedChange={(actif) => changerQuantite(achat, actif ? 1 : 0)}
                  />
                ) : (
                  <span role="group" aria-labelledby={id} className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Un de moins"
                      disabled={valeur === 0}
                      onClick={() => changerQuantite(achat, valeur - 1)}
                      className="size-9"
                    >
                      <MinusIcon />
                    </Button>
                    <span aria-live="polite" className={cn("w-8 text-center font-medium tabular-nums", valeur === 0 && "text-muted-foreground")}>
                      {valeur}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Un de plus"
                      disabled={complet || valeur >= achat.disponible}
                      onClick={() => changerQuantite(achat, valeur + 1)}
                      className="size-9"
                    >
                      <PlusIcon />
                    </Button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {achats && !(obligatoire && achats.length === 0) && (
        <div className="flex flex-col gap-1 text-sm">
          <p>
            {!fixe && (
              <>
                <span className="text-muted-foreground">Articles liés : </span>
                <span className="font-medium tabular-nums">
                  {lie} / {quantiteValide}
                </span>
              </>
            )}
            {quantiteValide > 0 && benefice !== null && !(obligatoire && sansAchat > 0) && (
              <>
                <span className="text-muted-foreground">{fixe ? "Bénéfice : " : " · bénéfice "}</span>
                <span className={cn("font-medium tabular-nums", benefice > 0 && "text-success", benefice < 0 && "text-loss")}>
                  {formatEuroSigne(benefice)}
                </span>
              </>
            )}
          </p>
          {sansAchat > 0 && (
            <p className={cn("text-muted-foreground", bloque && "text-destructive")}>
              {!obligatoire
                ? `${pluriel(sansAchat, "article")} sans achat lié : tout le prix de vente compte en bénéfice.`
                : quantiteValide > stock
                  ? `Tu en as seulement ${stock} en stock à cette date.`
                  : `Choisis encore ${pluriel(sansAchat, "article")} dans tes achats.`}
            </p>
          )}
        </div>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </section>
  );
}
