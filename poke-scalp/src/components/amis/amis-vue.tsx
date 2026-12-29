"use client";

import { type ReactNode, useState, useTransition } from "react";
import { CheckIcon, Loader2Icon, UserPlusIcon, UsersIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";
import type { Utilisateur } from "@/schemas/ami.schema";
import { accepterAmiAction, demanderAmiAction, retirerAmiAction } from "@/server/actions/ami.action";

export function AmisVue({ utilisateurs }: { utilisateurs: Utilisateur[] }) {
  const [ajout, setAjout] = useState(false);
  const avec = (etat: Utilisateur["etat"]) => utilisateurs.filter((u) => u.etat === etat);
  const amis = avec("ami");
  const recues = avec("recue");
  const envoyees = avec("envoyee");
  const ajouter = (
    <Button variant="or" size="lg" className="h-11" onClick={() => setAjout(true)}>
      <UserPlusIcon />
      Ajouter
    </Button>
  );

  return (
    <div className="max-w-2xl">
      <PageHeader title="Amis" actions={amis.length > 0 && ajouter} />
      <div className="flex flex-col gap-6">
        {recues.length > 0 && (
          <Section titre={recues.length > 1 ? "Demandes reçues" : "Demande reçue"}>
            {recues.map((u) => (
              <Personne key={u.id_user} pseudo={u.pseudo}>
                <Repondre utilisateur={u} />
              </Personne>
            ))}
          </Section>
        )}
        {amis.length > 0 ? (
          <Section titre={`Mes amis (${amis.length})`}>
            {amis.map((u) => (
              <Personne key={u.id_user} pseudo={u.pseudo}>
                <RetirerAmi utilisateur={u} />
              </Personne>
            ))}
          </Section>
        ) : (
          <EmptyState icon={UsersIcon} title="Pas encore d'ami" description="Ajoute quelqu'un qui utilise PokeScalp." action={ajouter} />
        )}
        {envoyees.length > 0 && (
          <Section titre="En attente de réponse">
            {envoyees.map((u) => (
              <Personne key={u.id_user} pseudo={u.pseudo}>
                <BoutonAction variant="outline" action={() => retirerAmiAction(u.id_user)} succes={() => "Demande annulée"}>
                  Annuler
                </BoutonAction>
              </Personne>
            ))}
          </Section>
        )}
      </div>

      <Dialog open={ajout} onOpenChange={setAjout}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-1 overflow-y-auto">
          <DialogHeader className="pr-8">
            <DialogTitle>Ajouter un ami</DialogTitle>
            <DialogDescription>Vous serez amis dès que ta demande sera acceptée.</DialogDescription>
          </DialogHeader>
          <Proposes utilisateurs={utilisateurs.filter((u) => u.etat !== "ami")} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Tous les autres utilisateurs de l'app qui ne sont pas déjà des amis.
function Proposes({ utilisateurs }: { utilisateurs: Utilisateur[] }) {
  if (utilisateurs.length === 0) return <p className="py-4 text-center text-muted-foreground">Tu as déjà ajouté tout le monde.</p>;
  return (
    <ul className="flex flex-col divide-y divide-border">
      {utilisateurs.map((u) => (
        <Personne key={u.id_user} pseudo={u.pseudo}>
          {u.etat === "recue" ? (
            <Repondre utilisateur={u} />
          ) : u.etat === "envoyee" ? (
            <span className="text-xs text-muted-foreground">Demande envoyée</span>
          ) : (
            <BoutonAction
              variant="or"
              action={() => demanderAmiAction(u.id_user)}
              succes={(amis) => (amis ? `${u.pseudo} et toi êtes amis` : `Demande envoyée à ${u.pseudo}`)}
            >
              <UserPlusIcon />
              Ajouter
            </BoutonAction>
          )}
        </Personne>
      ))}
    </ul>
  );
}

function Section({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-medium text-muted-foreground">{titre}</h2>
      <ul className="flex flex-col divide-y divide-border rounded-xl bg-card px-4 ring-1 ring-border">{children}</ul>
    </section>
  );
}

function Personne({ pseudo, children }: { pseudo: string; children: ReactNode }) {
  return (
    <li className="flex min-h-16 items-center gap-3 py-2">
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15 font-semibold text-primary uppercase"
      >
        {pseudo[0]}
      </span>
      <span className="min-w-0 flex-1 truncate font-medium">{pseudo}</span>
      {children}
    </li>
  );
}

// Deux carrés, vert et rouge (mêmes teintes que « Supprimer ») : ensemble, ils font la largeur des autres boutons (w-24).
function Repondre({ utilisateur: { id_user, pseudo } }: { utilisateur: Utilisateur }) {
  return (
    <span className="flex shrink-0 gap-2">
      <BoutonAction
        nom={`Accepter ${pseudo}`}
        className="w-11 bg-success/20 text-success hover:bg-success/30"
        action={() => accepterAmiAction(id_user)}
        succes={() => `${pseudo} et toi êtes amis`}
      >
        <CheckIcon className="size-5" />
      </BoutonAction>
      <BoutonAction
        nom={`Refuser ${pseudo}`}
        variant="destructive"
        className="w-11"
        action={() => retirerAmiAction(id_user)}
        succes={() => "Demande refusée"}
      >
        <XIcon className="size-5" />
      </BoutonAction>
    </span>
  );
}

function BoutonAction<R>({
  variant = "default",
  className = "w-24",
  nom,
  action,
  succes,
  children,
}: {
  variant?: "default" | "or" | "outline" | "destructive";
  className?: string;
  // Pour un bouton sans texte.
  nom?: string;
  action: () => Promise<ActionResult<R>>;
  succes: (data: R) => string;
  children: ReactNode;
}) {
  const [pending, startTransition] = useTransition();
  const lancer = () =>
    startTransition(async () => {
      const result = await action();
      if (result.ok) toast.success(succes(result.data));
      else toast.error(result.error);
    });
  return (
    <Button variant={variant} className={cn("h-11 shrink-0", className)} aria-label={nom} onClick={lancer} disabled={pending}>
      {pending ? <Loader2Icon className="animate-spin" /> : children}
    </Button>
  );
}

function RetirerAmi({ utilisateur: { id_user, pseudo } }: { utilisateur: Utilisateur }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const retirer = () =>
    startTransition(async () => {
      const result = await retirerAmiAction(id_user);
      setOpen(false);
      if (result.ok) toast.success(`${pseudo} retiré de tes amis`);
      else toast.error(result.error);
    });
  return (
    <>
      <Button variant="ghost" className="size-10 shrink-0 text-muted-foreground" aria-label={`Retirer ${pseudo}`} onClick={() => setOpen(true)}>
        <XIcon />
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Retirer {pseudo} de tes amis ?</AlertDialogTitle>
            <AlertDialogDescription>Pour redevenir amis, il faudra une nouvelle demande.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Annuler</AlertDialogCancel>
            <Button variant="destructive" onClick={retirer} disabled={pending}>
              {pending && <Loader2Icon className="animate-spin" />}
              Retirer
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
