import type { ReactNode } from "react";
import {
  CheckCheckIcon,
  ClockIcon,
  HistoryIcon,
  LayersIcon,
  LayoutDashboardIcon,
  LockIcon,
  type LucideIcon,
  MegaphoneIcon,
  MinusIcon,
  PackageIcon,
  PackageOpenIcon,
  PaletteIcon,
  PlusIcon,
  RocketIcon,
  RefreshCwIcon,
  ScanLineIcon,
  SearchIcon,
  ShapesIcon,
  ShoppingCartIcon,
  SmartphoneIcon,
  SparklesIcon,
  SwordsIcon,
  TagIcon,
  TrendingUpIcon,
  TrophyIcon,
  UserIcon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react";
import {
  ExempleAjout,
  ExempleDashboard,
  ExempleDuel,
  ExemplePrix,
  ExemplePrixRapide,
  ExemplePrixVise,
  ExempleSet,
  ExempleStock,
  ExempleTiree,
} from "@/components/guide/exemples";
import { GuidePartie, Nom, Ouvrir, Point, Points, Question, Questions } from "@/components/guide/guide-partie";
import { SymboleRarete } from "@/components/blocs/symbole-rarete";
import { PageHeader } from "@/components/layout/page-header";
import { FluxBadge } from "@/components/operations/operation-badges";
import { WidgetContenu } from "@/components/widgets/widget-contenu";
import { NEW_OPERATION_HREF } from "@/lib/navigation";
import { SCANS_PAR_JOUR } from "@/lib/scan";

const RARETES_GUIDE = [
  "Commune",
  "Peu commune",
  "Rare",
  "Rare holo",
  "Double rare",
  "Ultra rare",
  "Illustration rare",
  "Illustration spéciale rare",
  "Hyper rare",
  "Méga hyper rare",
  "HIGH-TECH rare",
  "Chromatique rare",
  "Pikachu rare",
  "Futuriste rare",
  "Collection Classique",
  "RGB rare",
];

// Une partie par sujet, avec l'icône du menu : un exemple tiré de l'app, l'essentiel en quelques lignes,
// et trois questions au plus.
const PARTIES: { icone: LucideIcon; titre: string; resume: string; contenu: ReactNode }[] = [
  {
    icone: PlusIcon,
    titre: "Acheter et vendre",
    resume: "Le principe, en 3 étapes",
    contenu: (
      <>
        <ExempleAjout />
        <ul className="flex flex-col gap-2">
          <li className="flex items-center gap-2">
            <FluxBadge flux="scalp" /> Tu achètes pour revendre.
          </li>
          <li className="flex items-center gap-2">
            <FluxBadge flux="collection" /> Tu gardes pour toi.
          </li>
        </ul>
        <Points>
          <Point icone={PlusIcon} titre="Noter un achat">
            Appuie sur <Nom>+</Nom>, choisis ton article, puis le prix d&apos;un seul.
          </Point>
          <Point icone={ShoppingCartIcon} titre="Noter une vente">
            Touche l&apos;article dans <Nom>Stock</Nom>, puis <Nom>Vendre</Nom>. Mets le prix, la date et où tu l&apos;as
            vendu : ton achat est déjà relié et ton bénéfice s&apos;affiche tout de suite.
          </Point>
        </Points>
        <div className="flex flex-col gap-2 rounded-lg border border-primary/40 p-3">
          <p className="flex items-center gap-2 font-medium text-primary">
            <ScanLineIcon aria-hidden className="size-4" />
            Plus rapide : scanner une carte
          </p>
          <ol className="flex list-decimal flex-col gap-1 pl-5">
            <li>
              Appuie sur <Nom>+</Nom>, puis <Nom>Scanner la carte</Nom>.
            </li>
            <li>Remplis le cadre avec la carte, le numéro du bas bien net.</li>
            <li>Choisis ta carte : son nom, sa série et sa photo se remplissent. Il te reste à mettre le prix.</li>
          </ol>
          <p className="text-xs">{SCANS_PAR_JOUR} scans par jour, partagés entre tous les utilisateurs. Seulement pour les cartes, pas les boosters ni les scellés.</p>
        </div>
        <Questions>
          <Question titre="J'ai tiré la carte d'un booster">
            Choisis <Nom>Ouverte d&apos;un booster</Nom>. Son prix se calcule tout seul : ce que tu as ouvert dans
            l&apos;extension, divisé par tes cartes de booster. Exemple : 700 € ouverts et 100 cartes = 7 € par carte. Il s&apos;affiche dans
            une pastille en pointillés, pour ne pas le confondre avec un prix payé. En dessous
            de 5 cartes notées par article ouvert, choisis l&apos;article sur la fiche de la carte. Ce prix est indicatif : il ne
            compte pas dans tes dépenses.
          </Question>
          <Question titre="Ma carte de booster est à 0 €">
            Touche-la : si tu n&apos;as rien ouvert dans son extension, ou noté trop peu de cartes, choisis l&apos;article dont elle vient, par exemple
            un coffret pour une promo.
          </Question>
          <Question titre="Mon produit n'existe pas">
            Appuie sur <Nom>Nouveau produit</Nom>, au-dessus du champ.
          </Question>
          <Question titre="J'ai acheté le même article plusieurs fois">
            Quand tu le vends, allume l&apos;achat que tu veux vendre : l&apos;autre s&apos;éteint. Si tu en vends plusieurs à la
            fois, change la quantité, puis choisis autant d&apos;articles dans tes achats.
          </Question>
          <Question titre="Je vends une carte tirée d'un booster">
            Son prix calculé s&apos;affiche pour info, mais il n&apos;est pas retiré de ton bénéfice : il est déjà compté dans tes
            coffrets ouverts. Seul le prix de la gradation est retiré, si tu l&apos;as fait grader.
          </Question>
          <Question titre="Je vends un article que je n'ai jamais noté">
            Passe par <Nom>+</Nom>, puis <Nom>Vente</Nom>. Sans achat relié, tout le prix de vente compte en bénéfice.
          </Question>
          <Question titre="Aucun achat n'est proposé pour ma vente">
            Avec <Nom>+</Nom>, tout doit être pareil qu&apos;à l&apos;achat : Scalp ou Collection, le produit, la série et la langue. La vente ne
            peut pas être datée avant l&apos;achat.
          </Question>
        </Questions>
        <Ouvrir href={NEW_OPERATION_HREF}>Ajouter un achat</Ouvrir>
      </>
    ),
  },
  {
    icone: PackageIcon,
    titre: "Stock",
    resume: "Tout ce que tu possèdes encore",
    contenu: (
      <>
        <ExempleStock />
        <ExempleTiree />
        <Points>
          <Point icone={SearchIcon} titre="Retrouver un article">
            Touche <Nom>Carte</Nom> pour ne voir que les cartes, ou plusieurs boutons à la fois. Rien d&apos;allumé : tu vois
            tout. Tu peux aussi taper un nom : « gradée » affiche tes cartes gradées.
          </Point>
          <Point icone={PackageIcon} titre="Toucher un article">
            Tu vois ses prix et ses achats. Tu peux le modifier ou le vendre.
          </Point>
          <Point icone={PackageOpenIcon} titre="Ouvrir un booster ou un scellé">
            Seulement en Collection. Il quitte ton stock, mais reste dans tes dépenses.
          </Point>
        </Points>
        <div className="flex flex-col gap-2 rounded-lg border border-primary/40 p-3">
          <p className="flex items-center gap-2 font-medium text-primary">
            <MegaphoneIcon aria-hidden className="size-4 shrink-0" />
            Vendre ou annoncer plusieurs articles
          </p>
          <p>
            Appuie sur <Nom>Sélectionner</Nom>, puis touche tes articles. Ensuite, au choix :
          </p>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            <li>
              <Nom>Créer une annonce</Nom> : mets tes prix souhaités, puis copie le texte pour Facebook ou ailleurs. Tes prix
              d&apos;achat n&apos;y sont jamais.
            </li>
            <li>
              <Nom>Vendre</Nom> : une date et une source pour tous, un prix par article, puis <Nom>Confirmer</Nom>.
            </li>
          </ul>
          <p className="text-xs">L&apos;annonce ne change rien à ton stock, et l&apos;app ne la garde pas : copie-la avant de quitter.</p>
        </div>
        <Questions>
          <Question titre="Ajouter les cartes que j'ai tirées">
            Touche <Nom>Ouverts · hors stock</Nom>, puis <Nom>Ajouter les cartes tirées</Nom>.
          </Question>
          <Question titre="Voir les cartes que je n'affiche pas">
            Touche <Nom>Cartes non affichées</Nom>, au début du stock. Touche-la encore pour revenir.
          </Question>
          <Question titre="Le prix souhaité est déjà rempli">
            C&apos;est ton prix visé, si tu en as mis un sur l&apos;article. Tu peux le changer juste pour l&apos;annonce.
          </Question>
          <Question titre="Je me suis trompé dans une vente groupée">
            Chaque article a sa propre vente dans <Nom>Historique</Nom> : modifie-la, ou supprime-la pour remettre l&apos;article
            en stock.
          </Question>
        </Questions>
        <Ouvrir href="/stock">Voir mon stock</Ouvrir>
      </>
    ),
  },
  {
    icone: TrendingUpIcon,
    titre: "Prix du marché",
    resume: "Combien valent tes articles",
    contenu: (
      <>
        <ExemplePrix />
        <Points>
          <Point icone={TagIcon} titre="Le petit prix sous ton prix d'achat">
            <span className="font-medium text-success">Vert</span> : ça vaut plus.{" "}
            <span className="font-medium text-loss">Rouge</span> : ça vaut moins.{" "}
            <span className="font-medium text-mitige">Orange</span> : tu en as plusieurs, et ça vaut plus que l&apos;une mais moins que
            l&apos;autre. Gris : pareil, ou pas encore de prix.
          </Point>
          <Point icone={ClockIcon} titre="Mis à jour chaque matin">
            Entre 8 h et 11 h. Tu n&apos;as rien à faire.
          </Point>
        </Points>
        <Questions>
          <Question titre="D'où vient le prix ?">
            De Cardmarket. Article français : l&apos;annonce française la moins chère. Carte anglaise ou japonaise : la tendance,
            toutes langues mélangées.
          </Question>
          <Question titre="Pourquoi un ≈ devant certains prix ?">
            Pas d&apos;annonce française récente, ou carte à quelques centimes : le prix est alors la tendance toutes langues. C&apos;est un
            ordre d&apos;idée.
          </Question>
          <Question titre="Mon article n'a pas de prix">
            S&apos;il est nouveau, attends quelques jours. Pour une carte, vérifie son extension et choisis sa photo dans le
            catalogue. Les lots, les scellés anglais ou japonais et Autre n&apos;ont jamais de prix en ligne : touche
            l&apos;article et écris sa valeur toi-même. Si un prix est trouvé plus tard, il la remplace.
          </Question>
          <Question titre="Et une carte gradée ?">
            Tu écris sa valeur toi-même : touche la carte, regarde <Nom>Voir les ventes eBay</Nom>, note le montant, puis{" "}
            <Nom>OK</Nom>.
          </Question>
        </Questions>
        <Ouvrir href="/stock">Voir mes prix</Ouvrir>
      </>
    ),
  },
  {
    icone: ScanLineIcon,
    titre: "Prix rapide",
    resume: "En brocante : scanne une carte, vois son prix",
    contenu: (
      <>
        <ExemplePrixRapide />
        <Points>
          <Point icone={ScanLineIcon} titre="Scanner une carte">
            Sur téléphone, touche cette icône en haut à droite, à côté du menu. Mets la carte dans le cadre, le numéro du bas
            bien net, puis <Nom>Voir le prix</Nom>.
          </Point>
          <Point icone={RefreshCwIcon} titre="Enchaîner les cartes">
            La caméra reste ouverte. Les cartes déjà vues restent en dessous avec leur prix.
          </Point>
          <Point icone={PlusIcon} titre="Tu l'achètes ?">
            Touche <Nom>Scalp</Nom> ou <Nom>Collection</Nom> sous le prix : la carte est déjà remplie. Sinon, rien n&apos;est
            ajouté.
          </Point>
        </Points>
        <Questions>
          <Question titre="Le prix est-il fiable ?">
            C&apos;est un ordre d&apos;idée : la tendance Cardmarket, toutes langues mélangées, pour une carte en bon état. Une
            carte abîmée vaut moins.
          </Question>
          <Question titre="Ma carte n'est pas trouvée">
            Pose-la bien à plat, sans reflet, et réessaie. Si plusieurs cartes sont proposées, touche la tienne.
          </Question>
          <Question titre="Combien de scans par jour ?">
            {SCANS_PAR_JOUR}, partagés entre tous les utilisateurs, avec les scans faits pour ajouter une carte.
          </Question>
        </Questions>
      </>
    ),
  },
  {
    icone: RocketIcon,
    titre: "Prix visé",
    resume: "Savoir quand vendre",
    contenu: (
      <>
        <ExemplePrixVise />
        <Points>
          <Point icone={RocketIcon} titre="Choisir ton prix">
            Touche un article dans <Nom>Stock</Nom>, écris ton prix à côté de la fusée, puis <Nom>OK</Nom>.
          </Point>
          <Point icone={SparklesIcon} titre="Prix atteint !">
            La tuile devient dorée et un encadré apparaît sur l&apos;accueil.
          </Point>
          <Point icone={SearchIcon} titre="Voir où ça en est">
            Appuie sur la fusée au-dessus de la recherche du stock : tu vois ce qu&apos;il manque à chaque article.
          </Point>
        </Points>
        <Questions>
          <Question titre="Je reçois une notification ?">
            Oui, si tu les actives dans <Nom>Profil</Nom>. Elle part le matin, une seule fois par prix visé. Sur iPhone, il faut
            d&apos;abord ajouter PokeScalp à l&apos;écran d&apos;accueil. Les cartes gradées et les articles sans prix en ligne ne
            peuvent pas te prévenir.
          </Question>
        </Questions>
        <Ouvrir href="/stock">Choisir un article</Ouvrir>
      </>
    ),
  },
  {
    icone: LayersIcon,
    titre: "Blocs",
    resume: "Complète tes sets de cartes",
    contenu: (
      <>
        <ExempleSet />
        <Points>
          <Point icone={PlusIcon} titre="Ajouter une carte">
            Ouvre une extension, onglet <Nom>Set</Nom>, puis appuie sur le <Nom>+</Nom> de la carte. Si tu changes
            la date, elle est gardée pour la carte suivante.
          </Point>
          <Point icone={SparklesIcon} titre="Trier par rareté">
            Touche un ou plusieurs symboles pour ne voir que ces cartes. Rien d&apos;allumé : tu vois tout.
          </Point>
          <Point icone={MinusIcon} titre="Retirer une carte">
            Appuie sur son <Nom>−</Nom>.
          </Point>
          <Point icone={CheckCheckIcon} titre="J'ai tout le set">
            Ce bouton ajoute d&apos;un coup les cartes manquantes, comme tirées de boosters.
          </Point>
        </Points>
        <Questions>
          <Question titre="J'ai acheté la carte, son prix est en pointillés">
            Le <Nom>+</Nom> la note comme tirée d&apos;un booster. Choisis <Nom>Achetée</Nom> et mets son prix.
          </Question>
          <Question titre="Que veulent dire les symboles de rareté ?">
            Ce sont, pour la plupart, ceux imprimés en bas des cartes.
            <span className="mt-2 grid grid-cols-1 gap-1.5 min-[375px]:grid-cols-2">
              {RARETES_GUIDE.map((r) => (
                <span key={r} className="flex items-center gap-2">
                  <span className="flex w-12 shrink-0 justify-center">
                    <SymboleRarete rarete={r} />
                  </span>
                  {r}
                </span>
              ))}
            </span>
          </Question>
          <Question titre="« Afficher dans la collection »">
            Éteint, la carte compte dans le set mais pas dans ton stock. Pratique pour les communes. Tu les retrouves dans la
            case <Nom>Cartes non affichées</Nom> du stock. Il est
            allumé avec le <Nom>+</Nom> du menu, et éteint avec le <Nom>+</Nom> d&apos;une carte du set.
          </Question>
        </Questions>
        <Ouvrir href="/blocs">Voir les blocs</Ouvrir>
      </>
    ),
  },
  {
    icone: LayoutDashboardIcon,
    titre: "Dashboard et historique",
    resume: "Tes chiffres et tes opérations",
    contenu: (
      <>
        <ExempleDashboard />
        <Points>
          <Point icone={TrendingUpIcon} titre="Bénéfice">
            Tes ventes, moins ce que t&apos;avaient coûté les articles vendus.
          </Point>
          <Point icone={HistoryIcon} titre="Corriger une erreur">
            Dans <Nom>Historique</Nom>, touche l&apos;opération, puis <Nom>Modifier</Nom>. Tout se recalcule.
          </Point>
        </Points>
        <Questions>
          <Question titre="ROI ventes ou ROI global ?">
            <Nom>ROI ventes</Nom> compare ton bénéfice au coût des articles vendus, <Nom>ROI global</Nom> à toutes tes dépenses.
            +20 % = 20 € gagnés pour 100 € dépensés.
          </Question>
          <Question titre="Je paie un Discord chaque mois">
            Dans <Nom>Abonnements</Nom>, choisis-le dans la liste ou écris son nom, puis son prix. Sous ton bénéfice, le dashboard montre ce qu&apos;il te reste
            après l&apos;avoir payé. Tu l&apos;arrêtes ? Touche-le et mets une date de fin.
          </Question>
          <Question titre="C'est quoi le coût total de ma collection ?">
            Ce que t&apos;ont coûté les articles que tu as encore, avec la part des boosters et coffrets ouverts pour tes cartes.
            Valeur moins coût total = ton gain.
          </Question>
          <Question titre="Je ne peux pas supprimer un achat">
            Il est lié à des ventes : supprime d&apos;abord ces ventes.
          </Question>
        </Questions>
        <Ouvrir href="/dashboard">Voir mes stats</Ouvrir>
      </>
    ),
  },
  {
    icone: UsersIcon,
    titre: "Amis et duel",
    resume: "Compare tes statistiques avec tes amis",
    contenu: (
      <>
        <ExempleDuel />
        <Points>
          <Point icone={UserPlusIcon} titre="Ajouter un ami">
            Dans <Nom>Amis</Nom>, appuie sur <Nom>Ajouter</Nom> et choisis la personne. Elle doit accepter ta demande.
          </Point>
          <Point icone={CheckCheckIcon} titre="Répondre à une demande">
            Elle s&apos;affiche en haut de ton accueil : vert pour accepter, rouge pour refuser.
          </Point>
          <Point icone={SwordsIcon} titre="Lancer un duel">
            Appuie sur <Nom>Duel</Nom> à côté de ton ami. Il y a 5 statistiques : la meilleure des deux gagne un point.
          </Point>
        </Points>
        <Questions>
          <Question titre="Que voient mes amis ?">
            Ton niveau et les statistiques du duel : bénéfice, marge, articles vendus, meilleure vente (son nom et ton gain) et
            valeur de ta collection. Ils ne voient ni ton stock ni ton historique.
          </Question>
          <Question titre="Je reçois une notification pour une demande ?">
            Oui, si tu les actives dans <Nom>Profil</Nom>.
          </Question>
          <Question titre="Retirer un ami">
            Touche la croix à côté de son nom. Vous ne voyez plus vos statistiques.
          </Question>
        </Questions>
        <Ouvrir href="/amis">Voir mes amis</Ouvrir>
      </>
    ),
  },
  {
    icone: UserIcon,
    titre: "Profil",
    resume: "Niveau, couleurs, Random et widget",
    contenu: (
      <>
        <Points>
          <Point icone={TrophyIcon} titre="Ton niveau">
            Il monte avec ton bénéfice total. Touche-le pour voir tous les niveaux.
          </Point>
          <Point icone={PaletteIcon} titre="Tes réglages">
            Ton pseudo, ton mot de passe et la couleur du fond.
          </Point>
          <Point icone={LockIcon} titre="C'est privé">
            Les autres ne voient pas tes opérations. Seuls tes amis voient tes statistiques.
          </Point>
        </Points>
        <Questions>
          <Question icone={ShapesIcon} titre="Vendre autre chose que du Pokémon">
            <div className="flex flex-col gap-3">
              <p>
                Active <span className="font-medium text-random">Random</span> dans <Nom>Profil</Nom> : un vélo, une console, des
                vêtements… Ça compte dans ton bénéfice et ton niveau.
              </p>
              <p>
                Pour l&apos;éteindre, supprime d&apos;abord tes opérations Random dans <Nom>Historique</Nom>. Leur bénéfice
                disparaît aussi.
              </p>
            </div>
          </Question>
          <Question icone={SmartphoneIcon} titre="Installer le widget iPhone">
            <div className="flex flex-col gap-4">
              <WidgetContenu />
            </div>
          </Question>
        </Questions>
        <Ouvrir href="/profil">Mon profil</Ouvrir>
      </>
    ),
  },
];

export default function GuidePage() {
  return (
    <div className="max-w-3xl">
      <PageHeader title="Guide débutant" description="Touche une partie pour l'ouvrir." />
      <div className="flex flex-col gap-3">
        {PARTIES.map(({ contenu, ...partie }) => (
          <GuidePartie key={partie.titre} {...partie}>
            {contenu}
          </GuidePartie>
        ))}
      </div>
    </div>
  );
}
