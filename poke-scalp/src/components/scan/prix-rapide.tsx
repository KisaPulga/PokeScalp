"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ImageIcon, ScanLineIcon } from "lucide-react";
import { Drapeau } from "@/components/drapeau";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { usePhotoCatalogue } from "@/hooks/use-photo-catalogue";
import { formatEuro } from "@/lib/format";
import { FLUX_LABEL } from "@/lib/labels";
import { nomDeCarte } from "@/lib/photo";
import { photographier } from "@/lib/photo-scan";
import { adresse } from "@/lib/position";
import { type CartePrix, cleCarte } from "@/lib/scan";
import { hrefAvec } from "@/lib/url";
import { cn } from "@/lib/utils";
import { scannerPrixAction } from "@/server/actions/scan.action";
import { Cadre } from "./cadre";
import { Alertes, Compteur, useScan } from "./use-scan";

// Dernières cartes vues, gardées tant que l'app reste ouverte.
const MAX_VUES = 20;

// « Prix rapide » (brocante, échange) : on scanne une carte pour voir son prix, sans rien ajouter. La caméra reste
// ouverte entre deux cartes.
export function PrixRapide() {
  const [ouvert, setOuvert] = useState(false);
  const [vues, setVues] = useState<CartePrix[]>([]);
  return (
    <>
      <button
        type="button"
        aria-label="Scanner une carte pour voir son prix"
        onClick={() => setOuvert(true)}
        className="flex size-11 items-center justify-center rounded-lg text-primary outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ScanLineIcon className="size-6" />
      </button>
      <Dialog open={ouvert} onOpenChange={setOuvert}>
        <DialogContent
          voile="bg-black/75 supports-backdrop-filter:backdrop-blur-none"
          className="max-h-[calc(100dvh-1rem)] grid-cols-1 gap-3 overflow-y-auto sm:max-w-sm"
        >
          {/* Monté seulement quand la fenêtre est ouverte : la caméra s'éteint à la fermeture. */}
          <Prix
            vues={vues}
            onVue={(carte) => setVues((v) => [carte, ...v.filter((c) => cleCarte(c) !== cleCarte(carte))].slice(0, MAX_VUES))}
            onAjouter={() => setOuvert(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

// rien : le dernier scan n'a pas trouvé de carte (texte lu par l'IA, s'il y en a un).
type Etat = { vue: "depart" } | { vue: "carte"; carte: CartePrix } | { vue: "choix"; cartes: CartePrix[] } | { vue: "rien"; lue: string | null };

function Prix({ vues, onVue, onAjouter }: { vues: CartePrix[]; onVue: (carte: CartePrix) => void; onAjouter: () => void }) {
  const [etat, setEtat] = useState<Etat>({ vue: "depart" });
  const montrer = (carte: CartePrix) => {
    setEtat({ vue: "carte", carte });
    onVue(carte);
  };
  const { analyser, lecture, erreur, attente, bloque, compteur, champFichier, choisirPhoto } = useScan(scannerPrixAction, ({ cartes, lue }) => {
    if (cartes.length === 1) montrer(cartes[0]);
    else setEtat(cartes.length > 1 ? { vue: "choix", cartes } : { vue: "rien", lue });
  });
  const autres = vues.filter((c) => etat.vue !== "carte" || cleCarte(c) !== cleCarte(etat.carte));

  return (
    <>
      <DialogHeader className="gap-1 pr-8">
        <DialogTitle>Prix rapide</DialogTitle>
        <DialogDescription>Carte dans le cadre, numéro du bas bien net. Rien n&apos;est ajouté.</DialogDescription>
      </DialogHeader>
      <Cadre
        lecture={lecture}
        bloque={bloque}
        onPhoto={(video) => analyser(() => photographier(video))}
        bouton="Voir le prix"
        className="max-w-[min(15rem,calc((100dvh-25rem)*0.716))]"
      >
        <Button
          type="button"
          variant="outline"
          className="size-12"
          aria-label="Choisir une photo"
          onClick={choisirPhoto}
          disabled={lecture || bloque}
        >
          <ImageIcon />
        </Button>
      </Cadre>
      {champFichier}
      <Alertes attente={attente} erreur={erreur} />
      <div aria-live="polite" className={cn("flex flex-col gap-2 transition-opacity empty:hidden", lecture && "opacity-40")}>
        {etat.vue === "carte" && (
          // La fenêtre ne s'ouvre que dans le navigateur : l'adresse est toujours connue ici.
          <Resultat key={cleCarte(etat.carte)} carte={etat.carte} retour={adresse()} onAjouter={onAjouter} />
        )}
        {etat.vue === "choix" && (
          <>
            <p className="font-medium">Laquelle est-ce ?</p>
            <Liste cartes={etat.cartes} onChoisir={montrer} />
          </>
        )}
        {etat.vue === "rien" && (
          <p className="text-center">
            {etat.lue ? `« ${etat.lue} » : carte introuvable.` : "Numéro illisible. Réessaie bien à plat, sans reflet."}
          </p>
        )}
      </div>
      {autres.length > 0 && etat.vue !== "choix" && (
        <section className="flex flex-col gap-2">
          <h3 className="text-xs text-muted-foreground">Dernières cartes vues</h3>
          <Liste cartes={autres} onChoisir={(carte) => setEtat({ vue: "carte", carte })} />
        </section>
      )}
      <Compteur>{compteur}</Compteur>
      <p className="text-center text-xs text-muted-foreground">
        ≈ Tendance Cardmarket, toutes langues, carte en bon état. Photo lue par une IA (Groq ou Cloudflare), pas gardée.
      </p>
    </>
  );
}

const texteDuPrix = (prix: number | null) => (prix === null ? "Pas de prix" : `≈ ${formatEuro(prix)}`);

// Servi aussi d'exemple dans le guide. retour : la page où revenir après l'ajout.
export function Resultat({ carte, retour, onAjouter }: { carte: CartePrix; retour: string; onAjouter: () => void }) {
  const photo = usePhotoCatalogue(carte.photo);
  return (
    <div className="flex gap-3 rounded-xl border border-primary/40 bg-card p-3">
      <Vignette photo={photo} className="w-16" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Nom carte={carte} />
        <p className={cn("font-semibold tabular-nums", carte.prix === null ? "text-lg text-muted-foreground" : "text-2xl text-primary")}>
          {texteDuPrix(carte.prix)}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Ajouter :</span>
          {(["scalp", "collection"] as const).map((flux) => (
            <Link
              key={flux}
              href={hrefAvec("/operations/nouvelle", {}, {
                type: "achat",
                flux,
                carte: 1,
                nom: nomDeCarte(carte.photo),
                serie: carte.id_serie,
                langue: carte.langue,
                image: photo.url ?? undefined,
                retour,
              })}
              onClick={onAjouter}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              {FLUX_LABEL[flux]}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function Liste({ cartes, onChoisir }: { cartes: CartePrix[]; onChoisir: (carte: CartePrix) => void }) {
  return (
    <ul className="flex flex-col gap-2">
      {cartes.map((carte) => (
        <Ligne key={cleCarte(carte)} carte={carte} onChoisir={() => onChoisir(carte)} />
      ))}
    </ul>
  );
}

function Ligne({ carte, onChoisir }: { carte: CartePrix; onChoisir: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onChoisir}
        className="flex w-full items-center gap-3 rounded-xl border border-border p-2 text-left outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Vignette photo={usePhotoCatalogue(carte.photo)} className="w-9" />
        <span className="min-w-0 flex-1">
          <Nom carte={carte} />
        </span>
        <span className={cn("shrink-0 font-semibold tabular-nums", carte.prix === null && "text-xs font-normal text-muted-foreground")}>
          {texteDuPrix(carte.prix)}
        </span>
      </button>
    </li>
  );
}

function Nom({ carte }: { carte: CartePrix }) {
  return (
    <span className="block min-w-0">
      <span className="block truncate font-medium">{nomDeCarte(carte.photo)}</span>
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Drapeau langue={carte.langue} />
        <span className="truncate">{carte.serie_nom}</span>
      </span>
    </span>
  );
}

function Vignette({ photo: { url, onError }, className }: { photo: ReturnType<typeof usePhotoCatalogue>; className: string }) {
  return url ? (
    <Image key={url} src={url} alt="" width={245} height={337} unoptimized onError={onError} className={cn("h-auto shrink-0 self-start rounded-[4%]", className)} />
  ) : (
    <span className={cn("flex aspect-[63/88] shrink-0 items-center justify-center self-start rounded-[4%] bg-muted", className)}>
      <ImageIcon className="size-4 text-muted-foreground" aria-hidden />
    </span>
  );
}
