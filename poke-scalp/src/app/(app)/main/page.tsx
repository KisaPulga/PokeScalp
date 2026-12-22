import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  HistoryIcon,
  LayoutDashboardIcon,
  Link2Icon,
  PackageIcon,
  PlusIcon,
  ShoppingBagIcon,
  TrendingUpIcon,
  UserIcon,
  type LucideIcon,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { WidgetSection } from "@/components/widgets/widget-section";
import { NEW_OPERATION_HREF } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { requireUser, userService } from "@/server/services/user.service";

type PageCard = { href: string; titre: string; description: string; bouton: string; icon: LucideIcon };

const PAGES: PageCard[] = [
  {
    href: NEW_OPERATION_HREF,
    titre: "Nouvelle opération",
    description: "Enregistre un achat ou une vente. Pour une vente, l'app retrouve tes achats et calcule le bénéfice.",
    bouton: "Ajouter",
    icon: PlusIcon,
  },
  {
    href: "/stock",
    titre: "Stock",
    description: "Ce que tu possèdes encore, regroupé par article, avec sa valeur au prix d'achat réel.",
    bouton: "Voir le stock",
    icon: PackageIcon,
  },
  {
    href: "/historique",
    titre: "Historique",
    description: "Toutes tes opérations, des plus récentes aux plus anciennes, avec recherche et filtres.",
    bouton: "Voir l'historique",
    icon: HistoryIcon,
  },
  {
    href: "/dashboard",
    titre: "Dashboard",
    description: "Dépenses, ventes, bénéfice et ROI par semaine, mois ou année, avec graphiques.",
    bouton: "Voir les stats",
    icon: LayoutDashboardIcon,
  },
  {
    href: "/profil",
    titre: "Profil",
    description: "Ton pseudo, ton mot de passe et la déconnexion.",
    bouton: "Mon profil",
    icon: UserIcon,
  },
];

const ETAPES: { titre: string; description: string; icon: LucideIcon }[] = [
  {
    titre: "1. Enregistre tes achats",
    description: "Produit, quantité, prix et source : ils rejoignent ton stock.",
    icon: ShoppingBagIcon,
  },
  {
    titre: "2. Vends en liant tes achats",
    description: "L'app propose les achats les plus anciens d'abord (FIFO). Tu peux ajuster à la main.",
    icon: Link2Icon,
  },
  {
    titre: "3. Suis ta rentabilité",
    description: "Bénéfice calculé avec le vrai prix d'achat, jamais un prix moyen.",
    icon: TrendingUpIcon,
  },
];

export default function MainPage() {
  return (
    <div className="flex flex-col gap-8">
      <section className="relative overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/15 via-card to-card p-6 sm:p-8">
        <Suspense fallback={<Skeleton className="h-5 w-32" />}>
          <Salutation />
        </Suspense>
        <h1 className="mt-2 max-w-2xl text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">
          Suis tes achats et ventes Pokémon, <span className="text-primary">sans te perdre dans les chiffres</span>
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">
          PokeScalp garde la trace de chaque article : ce que tu as payé, ce qu&apos;il te reste et ce que tu as
          vraiment gagné en revendant.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Link href={NEW_OPERATION_HREF} className={cn(buttonVariants({ size: "lg" }), "h-11 px-4")}>
            <PlusIcon />
            Ajouter une opération
          </Link>
          <Link href="/dashboard" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-4")}>
            Voir mes stats
            <ArrowRightIcon />
          </Link>
        </div>
      </section>

      <section aria-labelledby="etapes-titre" className="flex flex-col gap-3">
        <h2 id="etapes-titre" className="text-lg font-semibold">
          Comment ça marche
        </h2>
        <div className="grid gap-3 md:grid-cols-3">
          {ETAPES.map(({ titre, description, icon: Icon }) => (
            <Card key={titre} className="gap-2 px-4">
              <Icon className="size-5 text-primary" />
              <h3 className="font-medium">{titre}</h3>
              <p className="text-muted-foreground">{description}</p>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="flux-titre" className="flex flex-col gap-3">
        <h2 id="flux-titre" className="text-lg font-semibold">
          Scalp et Collection, toujours séparés
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Card className="gap-1 px-4">
            <h3 className="font-medium text-primary">Scalp</h3>
            <p className="text-muted-foreground">Ce que tu achètes pour le revendre : stock, ventes, bénéfice et ROI.</p>
          </Card>
          <Card className="gap-1 px-4">
            <h3 className="font-medium text-sky-300">Collection</h3>
            <p className="text-muted-foreground">
              Ce que tu gardes pour toi. Un scellé ou un booster ouvert sort du stock mais reste dans tes achats.
            </p>
          </Card>
        </div>
      </section>

      <section aria-labelledby="pages-titre" className="flex flex-col gap-3">
        <h2 id="pages-titre" className="text-lg font-semibold">
          Les pages de l&apos;app
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PAGES.map(({ href, titre, description, bouton, icon: Icon }) => (
            <Card key={href} className="gap-3 px-4 transition-colors hover:ring-primary/40">
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                  <Icon className="size-4" />
                </span>
                <h3 className="font-medium">{titre}</h3>
              </div>
              <p className="flex-1 text-muted-foreground">{description}</p>
              <Link href={href} className={cn(buttonVariants({ variant: "outline" }), "h-10 self-start px-3")}>
                {bouton}
                <ArrowRightIcon />
              </Link>
            </Card>
          ))}
        </div>
      </section>

      <WidgetSection />
    </div>
  );
}

async function Salutation() {
  const user = await requireUser();
  const { pseudo } = await userService.getProfil(user.id);
  return <p className="text-sm font-medium text-primary">Salut {pseudo} 👋</p>;
}
