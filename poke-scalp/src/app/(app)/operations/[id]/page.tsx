import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LayersIcon, PencilIcon, ShoppingCartIcon } from "lucide-react";
import { ArticlePhoto } from "@/components/article-photo";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BackButton } from "@/components/back-button";
import { PageHeader } from "@/components/layout/page-header";
import { ChoixOuverture } from "@/components/operations/choix-ouverture";
import { DeleteOperationButton } from "@/components/operations/delete-operation-button";
import { PrixTire } from "@/components/prix-tire";
import { OuvertureButton } from "@/components/stock/ouverture-button";
import { FluxBadge, PendingBadge, TypeBadge } from "@/components/operations/operation-badges";
import { formatDate, formatEuro, formatEuroSigne, pluriel } from "@/lib/format";
import { beneficeOperation, nomOperation, sousTitre } from "@/lib/operation";
import { arrondi } from "@/lib/fifo";
import { TYPE_AUTRE } from "@/lib/labels";
import { calculBooster, estTiree, prixReel } from "@/lib/prix-booster";
import { peutOuvrir } from "@/lib/stock";
import { cheminRetour, hrefAvec } from "@/lib/url";
import { cn } from "@/lib/utils";
import { idSchema } from "@/schemas/serie.schema";
import { lireOperation } from "@/server/lectures";
import type { OperationAvecLiens } from "@/server/services/operation.service";
import { requireUser } from "@/server/services/user.service";

// Pas de squelette ici, exprès : React le garde au moins 300 ms à l'écran, plus longtemps que la lecture elle-même.
// La ligne touchée s'allume (LienPrepare), puis la page s'affiche d'un coup.
export const instant = false;

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 truncate font-medium">{children}</dd>
    </div>
  );
}

export default async function OperationPage({ params, searchParams }: PageProps<"/operations/[id]">) {
  await requireUser();
  // Arrivé depuis le stock ou une extension : la modification y ramènera.
  const retour = cheminRetour((await searchParams).retour);
  const id = idSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const detail = await lireOperation(id.data);
  if (!detail) notFound();

  const { operation: o } = detail;
  const achat = o.type_operation === "achat";
  const vendu = o.quantite_vendue ?? 0;
  const booster = calculBooster(o);
  const restant = o.quantite_restante ?? 0;
  const ouvert = achat ? o.quantite_ouverte : 0;
  const ouvrable = achat && peutOuvrir(o);
  // Photo de l'utilisateur en priorité, sinon celle du catalogue ou du produit.
  const photo = detail.photoPerso ?? o.image_affichee;

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <BackButton fallback="/historique" />
      <div className="flex flex-wrap items-center gap-1.5">
        <TypeBadge type={o.type_operation} />
        <FluxBadge flux={o.flux} />
        {o.produit_statut === "pending" && o.type_libelle !== TYPE_AUTRE && <PendingBadge />}
      </div>
      <PageHeader
        title={nomOperation(o)}
        description={sousTitre(o)}
        actions={
          <div className="flex w-full gap-2 sm:w-auto">
            <Link
              href={hrefAvec(`/operations/${o.id_operation}/modifier`, {}, { retour })}
              className={cn(buttonVariants({ size: "lg" }), "h-11 flex-1 md:h-9")}
            >
              <PencilIcon />
              Modifier
            </Link>
            {achat && restant > 0 && (
              <Link
                href={hrefAvec("/operations/nouvelle", {}, {
                  type: "vente",
                  flux: o.flux,
                  produit: o.id_produit,
                  nom: o.nom_libre,
                  gradation: o.id_gradation,
                  note: o.note_gradation,
                  label: o.label_gradation,
                  langue: o.langue,
                  serie: o.id_serie,
                  image: o.image_affichee,
                })}
                className={cn(buttonVariants({ variant: "vente", size: "lg" }), "h-11 flex-1 md:h-9")}
              >
                <ShoppingCartIcon />
                Vendre
              </Link>
            )}
            {!(achat && vendu > 0) && (
              <DeleteOperationButton
                id={o.id_operation}
                retour={retour}
                description={
                  achat
                    ? "C'est définitif."
                    : "C'est définitif. Les articles liés reviennent dans ton stock."
                }
              />
            )}
          </div>
        }
      />

      <Card className="gap-5 p-5 sm:flex-row sm:items-start">
        {photo && (
          <div className="flex shrink-0 gap-3 self-center sm:self-start">
            <span className="relative h-44 w-36">
              <ArticlePhoto url={photo} alt={`${nomOperation(o)} (avant)`} className="items-start justify-center" />
            </span>
            {detail.photoPersoDos && (
              <span className="relative h-44 w-36">
                <ArticlePhoto url={detail.photoPersoDos} alt={`${nomOperation(o)} (dos)`} className="items-start justify-center" />
              </span>
            )}
          </div>
        )}
        <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
          <Info label="Date">{formatDate(o.date_operation)}</Info>
          <Info label="Source">{o.source_libelle}</Info>
          <Info label="Quantité">{o.quantite}</Info>
          <Info label={booster ? "Prix automatique" : "Prix unitaire"}>
            {booster ? <PrixTire>{formatEuro(prixReel(o))}</PrixTire> : formatEuro(prixReel(o))}
          </Info>
          {Number(o.prix_gradation ?? 0) > 0 && (
            <Info label="Dont gradation">{formatEuro(Number(o.prix_gradation))}</Info>
          )}
          <Info label="Total">
            {booster ? (
              <PrixTire>{formatEuro(arrondi(o.quantite * prixReel(o)))}</PrixTire>
            ) : (
              formatEuro(arrondi(o.quantite * prixReel(o)))
            )}
          </Info>
          {achat ? (
            <>
              <Info label="Vendus">{vendu}</Info>
              <Info label="En stock">{restant}</Info>
              {(ouvrable || ouvert > 0) && <Info label="Ouverts">{ouvert}</Info>}
              {!o.afficher_collection && <Info label="Collection">Seulement dans le Set</Info>}
            </>
          ) : (
            <ResumeVente operation={o} />
          )}
          {estTiree(o) && (
            <div className="col-span-full">
              <ChoixOuverture
                ids={[o.id_operation]}
                idSerie={o.id_serie}
                idOuverture={o.id_ouverture}
                calcul={booster}
                hrefModifier={hrefAvec(`/operations/${o.id_operation}/modifier`, {}, { retour })}
              />
            </div>
          )}
        </dl>
      </Card>

      {ouvrable && (restant > 0 || ouvert > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          {restant > 0 && (
            <OuvertureButton idOperation={o.id_operation} maximum={restant} nom={nomOperation(o)} large />
          )}
          {ouvert > 0 && (
            <OuvertureButton idOperation={o.id_operation} maximum={ouvert} nom={nomOperation(o)} sens="remettre" large />
          )}
          {ouvert > 0 && o.id_serie && (
            <Link
              href={hrefAvec(`/blocs/${o.id_serie}`, {}, { flux: "set" })}
              className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "h-11 md:h-9")}
            >
              <LayersIcon />
              Ajouter les cartes tirées
            </Link>
          )}
        </div>
      )}

      {achat && vendu > 0 && (
        <p className="text-sm text-muted-foreground">
          Impossible à supprimer : il est lié à des ventes. Supprime-les d&apos;abord, ou retire leurs liens.
        </p>
      )}

      <Liens detail={detail} />
    </div>
  );
}

function ResumeVente({ operation: o }: { operation: OperationAvecLiens["operation"] }) {
  const benefice = beneficeOperation(o);
  const lie = o.quantite_liee ?? 0;
  return (
    <>
      <Info label="Articles liés">
        {lie} / {o.quantite}
      </Info>
      <Info label="Coût d'achat lié">{formatEuro(Number(o.cout_lie ?? 0))}</Info>
      <Info label="Bénéfice">
        {benefice === null ? (
          "—"
        ) : (
          <span className={cn(benefice > 0 && "text-success", benefice < 0 && "text-loss")}>{formatEuroSigne(benefice)}</span>
        )}
      </Info>
      {lie < o.quantite && (
        <p className="col-span-full text-sm text-muted-foreground">
          {pluriel(o.quantite - lie, "article")} sans achat lié : tout le prix compte en bénéfice.
        </p>
      )}
    </>
  );
}

function Liens({ detail }: { detail: OperationAvecLiens }) {
  const achat = detail.operation.type_operation === "achat";
  if (detail.liens.length === 0) return null;

  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-medium">{achat ? "Ventes liées" : "Achats liés"}</h2>
      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {detail.liens.map(({ operation, quantite }) => (
          <li key={operation.id_operation}>
            <Link
              href={`/operations/${operation.id_operation}`}
              className="flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/40"
            >
              <span className="min-w-0 flex-1 truncate">
                <span className="font-medium">{formatDate(operation.date_operation)}</span>
                <span className="text-muted-foreground"> · {operation.source_libelle}</span>
              </span>
              <span className="shrink-0 tabular-nums">
                {quantite} × {formatEuro(Number(operation.prix_unitaire))}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
