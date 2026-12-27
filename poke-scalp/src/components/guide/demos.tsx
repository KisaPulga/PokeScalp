"use client";

import { useState, type ReactNode } from "react";
import { PackageIcon, PackageOpenIcon, PlusIcon, RocketIcon, RotateCcwIcon, ShoppingCartIcon, Trash2Icon, Undo2Icon } from "lucide-react";
import { FluxBadge, TypeBadge } from "@/components/operations/operation-badges";
import { NumberInput } from "@/components/forms/number-field";
import { SegmentedControl } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { couleurCote } from "@/lib/cote";
import { formatEuro, formatEuroSigne, pluriel } from "@/lib/format";
import { cn } from "@/lib/utils";

// Petites démos du guide : des exemples à toucher, sans aucun lien avec les vraies données de l'utilisateur.
function Demo({ consigne, children }: { consigne: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-3 text-foreground">
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="rounded-full bg-primary/15 px-2 py-0.5 font-semibold text-primary">Essaie</span>
        {consigne}
      </p>
      {children}
    </div>
  );
}

function Chiffre({ label, valeur, className }: { label: string; valeur: string; className?: string }) {
  return (
    <div className="rounded-lg bg-card px-2 py-2 text-center">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={cn("font-semibold tabular-nums transition-colors", className)}>{valeur}</p>
    </div>
  );
}

// 1. Le principe : acheter 5 boosters, en vendre 2, voir le stock et le bénéfice bouger.
const PRINCIPE = [
  { stock: 0, depense: 0, benefice: 0, bouton: "Acheter 5 boosters à 10 €" },
  { stock: 5, depense: 50, benefice: 0, bouton: "En vendre 2 à 15 €" },
  { stock: 3, depense: 50, benefice: 10, bouton: "Recommencer" },
];

export function DemoPrincipe() {
  const [etape, setEtape] = useState(0);
  const { stock, depense, benefice, bouton } = PRINCIPE[etape];
  const Icone = [PlusIcon, ShoppingCartIcon, RotateCcwIcon][etape];
  return (
    <Demo consigne="Achète, puis revends.">
      <div aria-hidden className="flex justify-center gap-2">
        {Array.from({ length: 5 }, (_, i) => (
          <span
            key={i}
            className={cn(
              "flex h-12 w-9 items-center justify-center rounded-md border transition-all duration-300",
              i < stock
                ? "border-primary/60 bg-primary/15 text-primary"
                : etape === 2
                  ? "-translate-y-1 border-success/50 bg-success/10 text-success"
                  : "border-dashed border-border text-muted-foreground/40"
            )}
          >
            {i >= stock && etape === 2 ? <span className="text-xs font-semibold">+5</span> : <PackageIcon className="size-4" />}
          </span>
        ))}
      </div>
      <div aria-live="polite" className="grid grid-cols-3 gap-2">
        <Chiffre label="Dépensé" valeur={formatEuro(depense)} />
        <Chiffre label="En stock" valeur={String(stock)} />
        <Chiffre label="Bénéfice" valeur={formatEuro(benefice)} className={cn(benefice > 0 && "text-success")} />
      </div>
      <Button type="button" variant="outline" className="h-11" onClick={() => setEtape((etape + 1) % PRINCIPE.length)}>
        <Icone />
        {bouton}
      </Button>
    </Demo>
  );
}

// 2. Ce que le formulaire demande selon le type d'article.
const TYPES = [
  { value: "scelle", label: "Scellé", champs: ["Précision (ETB, Display…)", "Langue", "Série", "Produit"], note: "Choisis la série : le produit se remplit souvent tout seul." },
  { value: "booster", label: "Booster", champs: ["Langue", "Série", "Produit"], note: "Le plus rapide : la série, puis le produit." },
  { value: "carte", label: "Carte", champs: ["Langue", "Série", "Nom de la carte", "Photo", "Loose ou gradée"], note: "Choisis sa photo dans le catalogue : le nom se remplit tout seul." },
  { value: "autre", label: "Autre", champs: ["Article"], note: "Écris simplement le nom de ton article." },
] as const;

export function DemoTypes() {
  const [type, setType] = useState<(typeof TYPES)[number]["value"]>("scelle");
  const { champs, note } = TYPES.find((t) => t.value === type) ?? TYPES[0];
  return (
    <Demo consigne="Qu'est-ce que tu as acheté ?">
      <SegmentedControl label="Type d'article" options={TYPES} value={type} onChange={setType} className="[&>button]:px-1 sm:w-full" />
      <div key={type} aria-live="polite" className="flex animate-in flex-col gap-2 fade-in slide-in-from-bottom-1 motion-reduce:animate-none">
        <ul className="flex flex-wrap gap-1.5">
          {champs.map((c) => (
            <li key={c} className="rounded-md border border-primary/40 bg-primary/10 px-2 py-1 text-xs">
              {c}
            </li>
          ))}
          <li className="rounded-md border border-border px-2 py-1 text-xs text-muted-foreground">Quantité, prix, date, source</li>
        </ul>
        <p className="text-xs text-muted-foreground">{note}</p>
      </div>
    </Demo>
  );
}

// 3. Le bénéfice selon le prix de vente, avec les mêmes champs que le formulaire.
const PRIX_ACHAT = 10;
export function DemoVente() {
  const [quantite, setQuantite] = useState(2);
  const [prix, setPrix] = useState(15);
  const valide = Number.isInteger(quantite) && quantite > 0 && prix >= 0;
  const benefice = valide ? (prix - PRIX_ACHAT) * quantite : 0;
  return (
    <Demo consigne="Boosters achetés 10 € pièce : change le prix.">
      <div className="grid grid-cols-2 gap-3 text-sm">
        <label htmlFor="demo-quantite" className="flex flex-col gap-1.5">
          Quantité
          <NumberInput id="demo-quantite" value={quantite} onChange={setQuantite} placeholder="1" />
        </label>
        <label htmlFor="demo-prix" className="flex flex-col gap-1.5">
          Prix unitaire
          <NumberInput id="demo-prix" value={prix} onChange={setPrix} decimal suffix="€" placeholder="0,00" />
        </label>
      </div>
      <div aria-live="polite" className="flex items-center justify-between gap-3 rounded-lg bg-card px-3 py-2.5">
        <span className="text-sm">
          Bénéfice
          <span className="block text-xs text-muted-foreground tabular-nums">
            {valide ? `${quantite} × (${formatEuro(prix)} − ${formatEuro(PRIX_ACHAT)})` : "Indique une quantité et un prix."}
          </span>
        </span>
        <span
          className={cn(
            "text-xl font-bold whitespace-nowrap tabular-nums transition-colors",
            benefice > 0 && "text-success",
            benefice < 0 && "text-loss"
          )}
        >
          {valide ? formatEuroSigne(benefice) : "—"}
        </span>
      </div>
    </Demo>
  );
}

// Le prix du marché, selon la langue de la carte et le prix payé.
const PRIX_MARCHE = [
  { value: "fr", label: "Française", nom: "Annonce FR la moins chère", prix: 20 },
  { value: "autre", label: "Anglaise / Jap", nom: "Tendance toutes langues", prix: 14 },
] as const;

export function DemoPrix() {
  const [langue, setLangue] = useState<(typeof PRIX_MARCHE)[number]["value"]>("fr");
  const [achat, setAchat] = useState(17);
  const { nom, prix } = PRIX_MARCHE.find((l) => l.value === langue) ?? PRIX_MARCHE[0];
  const valide = achat >= 0;
  return (
    <Demo consigne="Change la langue de la carte, ou le prix payé.">
      <SegmentedControl label="Langue de la carte" options={PRIX_MARCHE} value={langue} onChange={setLangue} className="sm:w-full" />
      <label htmlFor="demo-achat" className="flex flex-col gap-1.5 text-sm">
        Prix d&apos;achat
        <NumberInput id="demo-achat" value={achat} onChange={setAchat} decimal suffix="€" placeholder="0,00" />
      </label>
      <div aria-live="polite" className="flex items-center justify-between gap-3 rounded-lg bg-card px-3 py-2.5">
        <span className="text-sm">
          Prix du marché
          <span className="block text-xs text-muted-foreground">{nom}</span>
        </span>
        <span
          className={cn(
            "text-xl font-bold whitespace-nowrap tabular-nums transition-colors",
            valide ? couleurCote(prix, achat) : "text-muted-foreground"
          )}
        >
          {formatEuro(prix)}
        </span>
      </div>
    </Demo>
  );
}

// Prix visé : le marché bouge, la tuile devient dorée quand il atteint le prix voulu.
const MARCHES = [60, 70, 80, 90].map((prix) => ({ value: String(prix), label: `${prix} €` }));
export function DemoPrixVise() {
  const [marche, setMarche] = useState(MARCHES[0].value);
  const [vise, setVise] = useState(80);
  const defini = vise > 0;
  const atteint = defini && Number(marche) >= vise;
  return (
    <Demo consigne="Fais monter le prix du marché.">
      <SegmentedControl label="Prix du marché" options={MARCHES} value={marche} onChange={setMarche} className="sm:w-full" />
      <label htmlFor="demo-vise" className="flex flex-col gap-1.5 text-sm">
        <span className="flex items-center gap-2">
          <RocketIcon aria-hidden className="size-4 text-primary" />
          Prix visé
        </span>
        <NumberInput id="demo-vise" value={vise} onChange={setVise} decimal suffix="€" placeholder="0,00" />
      </label>
      <div
        aria-live="polite"
        className={cn(
          "flex flex-col rounded-xl border p-3",
          atteint ? "tuile-or border-or-vif text-primary-foreground" : "border-border bg-card"
        )}
      >
        <span className="text-sm font-medium">ETB acheté 50 €</span>
        <span className={cn("mt-1 text-sm font-medium tabular-nums", atteint ? "text-[#0b4a24]" : "text-success")}>
          Marché : {formatEuro(Number(marche))}
        </span>
        {defini && (
          <span className={cn("flex items-center gap-1 text-xs tabular-nums", atteint ? "font-bold" : "text-muted-foreground")}>
            <RocketIcon aria-hidden className="size-3.5" />
            {formatEuro(vise)}
            {atteint && " · Prix atteint !"}
          </span>
        )}
      </div>
    </Demo>
  );
}

// 4. Ouvrir un booster : il quitte le stock, mais reste dans les dépenses.
const BOOSTERS = 3;
export function DemoOuverture() {
  const [ouverts, setOuverts] = useState(0);
  const stock = BOOSTERS - ouverts;
  return (
    <Demo consigne="Ouvre un booster de ta collection.">
      <div aria-live="polite" className="grid grid-cols-2 gap-2">
        <Tuile titre="En stock" quantite={stock} icone={<PackageIcon className="size-4 text-primary" />} className="border-primary/40" />
        <Tuile titre="Ouverts · hors stock" quantite={ouverts} icone={<PackageOpenIcon className="size-4 text-muted-foreground" />} className="border-dashed" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="h-11" disabled={stock === 0} onClick={() => setOuverts(ouverts + 1)}>
          <PackageOpenIcon />
          Ouvrir
        </Button>
        <Button type="button" variant="outline" className="h-11" disabled={ouverts === 0} onClick={() => setOuverts(ouverts - 1)}>
          <Undo2Icon />
          Remettre
        </Button>
      </div>
      <p className="text-center text-xs text-muted-foreground">Dépenses : toujours {formatEuro(BOOSTERS * 6)}</p>
    </Demo>
  );
}

function Tuile({ titre, quantite, icone, className }: { titre: string; quantite: number; icone: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col rounded-xl border border-border bg-card p-3", className)}>
      <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        {titre}
        {icone}
      </span>
      <span key={quantite} className="mt-auto animate-in pt-2 text-lg font-semibold tabular-nums zoom-in-75 motion-reduce:animate-none">
        {formatEuro(quantite * 6)}
      </span>
      <span className="text-xs text-muted-foreground">{pluriel(quantite, "article")}</span>
    </div>
  );
}

// 5. Compléter un set : une carte grise prend sa couleur quand on l'ajoute.
const CARTES = [
  { nom: "Plante", couleur: "from-emerald-400 to-emerald-700" },
  { nom: "Feu", couleur: "from-orange-400 to-red-600" },
  { nom: "Eau", couleur: "from-sky-400 to-blue-700" },
  { nom: "Électrique", couleur: "from-yellow-300 to-amber-500" },
  { nom: "Psy", couleur: "from-fuchsia-400 to-purple-700" },
];

export function DemoSet() {
  const [possedees, setPossedees] = useState<number[]>([1]);
  const complet = possedees.length === CARTES.length;
  const basculer = (i: number) => setPossedees((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));
  return (
    <Demo consigne="Touche les cartes grises pour compléter le set.">
      <ul className="grid grid-cols-5 gap-2">
        {CARTES.map(({ nom, couleur }, i) => {
          const possedee = possedees.includes(i);
          return (
            <li key={nom}>
              <button
                type="button"
                aria-pressed={possedee}
                aria-label={`Carte ${nom}`}
                onClick={() => basculer(i)}
                className={cn(
                  "relative flex aspect-[5/7] w-full items-end justify-end rounded-md bg-gradient-to-br p-1 transition duration-300 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95",
                  couleur,
                  !possedee && "opacity-40 grayscale"
                )}
              >
                {!possedee && <PlusIcon aria-hidden className="size-4 rounded-full bg-black/60 p-0.5 text-white" />}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-col gap-1.5">
        <p aria-live="polite" className="flex justify-between text-xs">
          <span className={complet ? "font-medium text-primary" : "text-muted-foreground"}>
            {complet ? "Set complet 🎉" : "Cartes du set en stock"}
          </span>
          <span className="font-semibold tabular-nums">
            {possedees.length} / {CARTES.length}
          </span>
        </p>
        <div aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300"
            style={{ width: `${(possedees.length / CARTES.length) * 100}%` }}
          />
        </div>
      </div>
    </Demo>
  );
}

// 6. Filtrer l'historique.
const OPERATIONS = [
  { nom: "Booster", type: "vente", flux: "scalp", montant: 30 },
  { nom: "ETB", type: "achat", flux: "collection", montant: 55 },
  { nom: "Booster", type: "achat", flux: "scalp", montant: 50 },
] as const;
const FILTRES = [
  { value: "tout", label: "Tout" },
  { value: "achat", label: "Achats" },
  { value: "vente", label: "Ventes" },
] as const;

export function DemoHistorique() {
  const [filtre, setFiltre] = useState<(typeof FILTRES)[number]["value"]>("tout");
  return (
    <Demo consigne="Filtre tes opérations.">
      <SegmentedControl label="Type d'opération" options={FILTRES} value={filtre} onChange={setFiltre} className="sm:w-full" />
      <ul aria-live="polite" className="flex min-h-36 flex-col gap-2">
        {OPERATIONS.filter((o) => filtre === "tout" || o.type === filtre).map((o) => (
          <li
            key={`${o.type}-${o.nom}`}
            className="flex animate-in items-center gap-2 rounded-lg bg-card px-3 py-2.5 text-sm fade-in slide-in-from-left-2 motion-reduce:animate-none"
          >
            <span className="min-w-0 flex-1 truncate font-medium">{o.nom}</span>
            <TypeBadge type={o.type} />
            <FluxBadge flux={o.flux} />
            <span className="w-16 text-right tabular-nums">{formatEuro(o.montant)}</span>
          </li>
        ))}
      </ul>
    </Demo>
  );
}

// 7. Lire la barre des dépenses du dashboard.
const PARTS = [
  { cle: "vendu", label: "Vendu", montant: 40, couleur: "var(--vente)", aide: "Ce que t'avaient coûté les articles déjà vendus." },
  { cle: "ouvert", label: "Ouvert", montant: 25, couleur: "var(--ouvert)", aide: "Tes scellés et boosters ouverts : l'argent est dépensé, ils ne sont plus en stock." },
  { cle: "restant", label: "Restant", montant: 35, couleur: "var(--restant)", aide: "Ce qui est encore dans ton stock ou ton classeur." },
];

export function DemoDashboard() {
  const [cle, setCle] = useState("vendu");
  const choisie = PARTS.find((p) => p.cle === cle) ?? PARTS[0];
  return (
    <Demo consigne="Où sont passés tes 100 € ? Touche une part.">
      <div aria-hidden className="flex h-4 gap-0.5 overflow-hidden rounded-full">
        {PARTS.map((p) => (
          <span
            key={p.cle}
            className={cn("transition-opacity duration-300", p.cle !== cle && "opacity-30")}
            style={{ width: `${p.montant}%`, background: p.couleur }}
          />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {PARTS.map((p) => (
          <button
            key={p.cle}
            type="button"
            aria-pressed={p.cle === cle}
            onClick={() => setCle(p.cle)}
            className="flex min-h-11 flex-col items-center rounded-lg border border-border bg-card px-1 py-2 text-xs text-muted-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary/60 aria-pressed:text-foreground"
          >
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="size-2 rounded-full" style={{ background: p.couleur }} />
              {p.label}
            </span>
            <span className="text-sm font-semibold text-foreground tabular-nums">{formatEuro(p.montant)}</span>
          </button>
        ))}
      </div>
      <p key={cle} aria-live="polite" className="min-h-10 animate-in text-sm text-muted-foreground fade-in motion-reduce:animate-none">
        {choisie.aide}
      </p>
    </Demo>
  );
}

// 8. Random : activer l'option, ajouter un objet, et voir pourquoi l'interrupteur se bloque.
export function DemoRandom() {
  const [actif, setActif] = useState(false);
  const [achat, setAchat] = useState(false);
  const aide = !actif
    ? "Random est éteint : il n'apparaît nulle part dans l'app."
    : achat
      ? "Il reste un achat Random : l'interrupteur est bloqué. Supprime l'achat pour le débloquer."
      : "Random est allumé. Rien dans l'historique : tu peux encore l'éteindre.";
  return (
    <Demo consigne="Active Random, puis ajoute un objet.">
      <label className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-random/25 bg-random/10 px-3 py-2 text-sm font-medium">
        <span>
          Catégorie <span className="text-random">Random</span>
        </span>
        <Switch checked={actif} onCheckedChange={setActif} disabled={achat} className="data-checked:bg-random" />
      </label>
      <div className="flex min-h-12 items-center">
        {achat ? (
          <div className="flex w-full animate-in items-center gap-2 rounded-lg bg-card px-3 py-2.5 text-sm fade-in slide-in-from-left-2 motion-reduce:animate-none">
            <span className="min-w-0 flex-1 truncate font-medium">Vélo</span>
            <TypeBadge type="achat" />
            <FluxBadge flux="random" />
            <span className="w-16 text-right tabular-nums">{formatEuro(30)}</span>
          </div>
        ) : (
          <p className="w-full rounded-lg border border-dashed border-border py-3 text-center text-xs text-muted-foreground">
            Historique Random vide
          </p>
        )}
      </div>
      <p aria-live="polite" className="min-h-10 text-sm text-muted-foreground">
        {aide}
      </p>
      <Button type="button" variant="outline" className="h-11" disabled={!actif} onClick={() => setAchat(!achat)}>
        {achat ? <Trash2Icon /> : <PlusIcon />}
        {achat ? "Supprimer l'achat" : "Acheter un vélo à 30 €"}
      </Button>
    </Demo>
  );
}
