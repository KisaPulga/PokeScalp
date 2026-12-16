"use client";

import { useState, useTransition } from "react";
import { CheckIcon, Loader2Icon, MergeIcon, PackageSearchIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/empty-state";
import { SegmentedControl } from "@/components/segmented";
import { ProduitCombobox } from "@/components/operations/produit-combobox";
import { formatDate, pluriel } from "@/lib/format";
import type { ActionResult } from "@/lib/action-result";
import {
  fusionnerArticleAction,
  renommerArticleAction,
  supprimerArticleAction,
  validerArticleAction,
} from "@/server/actions/admin.action";
import type { ArticleAutre } from "@/server/services/admin.service";
import type { ProduitOption } from "@/server/services/catalogue.service";

type Onglet = "pending" | "approved";

// Articles « Autre » créés par les joueurs : les valider (visibles par tous), les renommer,
// les fusionner dans un article existant (doublons, fautes de frappe) ou supprimer ceux que personne n'utilise.
export function ArticlesAutre({ articles }: { articles: ArticleAutre[] }) {
  const enAttente = articles.filter((a) => a.statut === "pending");
  const valides = articles.filter((a) => a.statut === "approved");
  const [onglet, setOnglet] = useState<Onglet>(enAttente.length > 0 ? "pending" : "approved");
  const liste = onglet === "pending" ? enAttente : valides;
  // Cibles possibles d'une fusion : les articles déjà validés.
  const cibles: ProduitOption[] = valides.map((a) => ({
    id_produit: a.id_produit,
    nom: a.nom,
    statut: a.statut,
    id_type_item: "",
    id_serie: a.id_serie,
    serie_libelle: a.serie_nom,
    image_url: null,
  }));

  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl
        label="Statut"
        options={[
          { value: "pending", label: `En attente (${enAttente.length})` },
          { value: "approved", label: `Validés (${valides.length})` },
        ]}
        value={onglet}
        onChange={setOnglet}
      />
      {liste.length === 0 ? (
        <EmptyState
          icon={PackageSearchIcon}
          title={onglet === "pending" ? "Aucun nouvel article" : "Aucun article validé"}
          description={onglet === "pending" ? "Les articles « Autre » créés par les joueurs apparaîtront ici." : undefined}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {liste.map((article) => (
            // key avec le nom : la ligne repart du nom enregistré après un renommage.
            <ArticleLigne key={`${article.id_produit}|${article.nom}`} article={article} cibles={cibles} />
          ))}
        </ul>
      )}
    </div>
  );
}

function ArticleLigne({ article, cibles }: { article: ArticleAutre; cibles: ProduitOption[] }) {
  const [nom, setNom] = useState(article.nom);
  const [pending, startTransition] = useTransition();
  const [fusion, setFusion] = useState(false);
  const [suppression, setSuppression] = useState(false);
  const enAttente = article.statut === "pending";
  const nomModifie = nom.trim() !== article.nom && nom.trim() !== "";
  const utilise = article.nb_operations > 0;

  const lancer = (action: () => Promise<ActionResult>, succes: string, apres?: () => void) =>
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        toast.success(succes);
        apres?.();
      } else toast.error(result.error);
    });

  const details = [
    article.type_libelle !== "Autre" ? article.type_libelle : null,
    article.serie_nom,
    `par ${article.createur ?? "un compte supprimé"}`,
    `le ${formatDate(article.created_at.slice(0, 10))}`,
  ].filter(Boolean);

  return (
    <li>
      <Card className="gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={enAttente ? "default" : "secondary"}>{enAttente ? "En attente" : "Validé"}</Badge>
          <span className="text-xs text-muted-foreground">
            {utilise
              ? `Utilisé dans ${pluriel(article.nb_operations, "opération")} · ${pluriel(article.nb_utilisateurs, "joueur")}`
              : "Utilisé nulle part"}
          </span>
        </div>
        <Input
          aria-label="Nom de l'article"
          value={nom}
          onChange={(e) => setNom(e.target.value)}
          maxLength={120}
          disabled={pending}
          className="h-11 md:h-10"
        />
        <p className="text-xs text-muted-foreground">{details.join(" · ")}</p>
        <div className="flex flex-wrap gap-2">
          {enAttente ? (
            <Button
              type="button"
              onClick={() =>
                lancer(() => validerArticleAction({ id: article.id_produit, nom }), `« ${nom.trim()} » validé`)
              }
              disabled={pending || !nom.trim()}
            >
              {pending ? <Loader2Icon className="animate-spin" /> : <CheckIcon />}
              {nomModifie ? "Renommer et valider" : "Valider"}
            </Button>
          ) : (
            nomModifie && (
              <Button
                type="button"
                onClick={() => lancer(() => renommerArticleAction({ id: article.id_produit, nom }), "Article renommé")}
                disabled={pending}
              >
                {pending ? <Loader2Icon className="animate-spin" /> : <CheckIcon />}
                Renommer
              </Button>
            )
          )}
          <Button type="button" variant="outline" onClick={() => setFusion(true)} disabled={pending}>
            <MergeIcon />
            Fusionner
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            onClick={() => setSuppression(true)}
            disabled={pending}
          >
            <Trash2Icon />
            Supprimer
          </Button>
        </div>
      </Card>

      <FusionDialog
        open={fusion}
        onClose={() => setFusion(false)}
        article={article}
        cibles={cibles.filter((c) => c.id_produit !== article.id_produit)}
      />

      <AlertDialog open={suppression} onOpenChange={setSuppression}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer « {article.nom} » ?</AlertDialogTitle>
            <AlertDialogDescription>
              {utilise
                ? `Impossible : il est utilisé dans ${pluriel(article.nb_operations, "opération")}. Fusionne-le plutôt dans un article validé.`
                : "Personne ne l'utilise. Il disparaîtra de la liste des articles."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{utilise ? "Fermer" : "Annuler"}</AlertDialogCancel>
            {!utilise && (
              <Button
                type="button"
                variant="destructive"
                disabled={pending}
                onClick={() =>
                  lancer(() => supprimerArticleAction(article.id_produit), "Article supprimé", () => setSuppression(false))
                }
              >
                {pending ? <Loader2Icon className="animate-spin" /> : <Trash2Icon />}
                Supprimer
              </Button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}

// Fusion : les opérations de l'article passent sur l'article choisi (déjà validé), puis il est supprimé.
function FusionDialog({
  open,
  onClose,
  article,
  cibles,
}: {
  open: boolean;
  onClose: () => void;
  article: ArticleAutre;
  cibles: ProduitOption[];
}) {
  const [cible, setCible] = useState<ProduitOption | null>(null);
  const [pending, startTransition] = useTransition();

  const fusionner = () =>
    startTransition(async () => {
      if (!cible) return;
      const result = await fusionnerArticleAction({ id_source: article.id_produit, id_cible: cible.id_produit });
      if (result.ok) {
        toast.success(`« ${article.nom} » fusionné dans « ${cible.nom} »`);
        onClose();
      } else toast.error(result.error);
    });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Fusionner « {article.nom} »</DialogTitle>
          <DialogDescription>
            {article.nb_operations > 0
              ? `Ses ${pluriel(article.nb_operations, "opération")} passeront sur l'article choisi, puis il sera supprimé.`
              : "Il sera supprimé : personne ne l'utilise."}
          </DialogDescription>
        </DialogHeader>
        {cibles.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun article validé : valide d&apos;abord celui qui doit rester.</p>
        ) : (
          <ProduitCombobox
            id={`fusion-${article.id_produit}`}
            produits={cibles}
            value={cible}
            onChange={setCible}
            onInputChange={() => {}}
            placeholder="Article validé qui le remplace"
            libre
            effacable={cible !== null}
          />
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            Annuler
          </Button>
          <Button type="button" onClick={fusionner} disabled={pending || !cible}>
            {pending ? <Loader2Icon className="animate-spin" /> : <MergeIcon />}
            Fusionner
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
