import type { ReactNode } from "react";
import {
  DemoDashboard,
  DemoHistorique,
  DemoOuverture,
  DemoPrincipe,
  DemoPrix,
  DemoPrixVise,
  DemoRandom,
  DemoSet,
  DemoTypes,
  DemoVente,
} from "@/components/guide/demos";
import { Etape, Etapes, GuidePartie, Nom, Ouvrir, Question, Questions } from "@/components/guide/guide-partie";
import { PageHeader } from "@/components/layout/page-header";
import { WidgetContenu } from "@/components/widgets/widget-contenu";
import { NEW_OPERATION_HREF } from "@/lib/navigation";
import { RANKS } from "@/lib/ranks";

// Une partie par onglet : une démo à toucher, les étapes, puis les questions repliées.
// Le numéro vient de la place dans la liste.
const PARTIES: { titre: string; resume: string; contenu: ReactNode }[] = [
  {
    titre: "Comprendre PokeScalp",
    resume: "Le principe en 2 clics",
    contenu: (
      <>
        <DemoPrincipe />
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-scalp/40 p-3">
            <p className="font-medium text-scalp">Scalp</p>
            <p>Tu achètes pour revendre.</p>
          </div>
          <div className="rounded-lg border border-collection/40 p-3">
            <p className="font-medium text-collection">Collection</p>
            <p>Tu gardes pour toi.</p>
          </div>
        </div>
        <Questions>
          <Question titre="Je peux mélanger scalp et collection ?">
            Non, les deux restent séparés : une vente Scalp ne peut pas utiliser un achat Collection.
          </Question>
          <Question titre="Et pour vendre autre chose que du Pokémon ?">
            Oui, avec la catégorie <span className="font-medium text-random">Random</span> : elle a sa propre partie dans
            ce guide.
          </Question>
          <Question titre="Où sont les onglets sur téléphone ?">
            En bas de l&apos;écran, avec le <Nom>+</Nom> au milieu. Blocs, Profil et ce guide sont dans le menu en haut à
            droite.
          </Question>
        </Questions>
      </>
    ),
  },
  {
    titre: "Ajouter un achat",
    resume: "Remplis ton stock avec le bouton +",
    contenu: (
      <>
        <DemoTypes />
        <Etapes>
          <Etape titre="Appuie sur +">
            Ou <Nom>Nouvelle opération</Nom> sur ordinateur, puis choisis <Nom>Achat</Nom>.
          </Etape>
          <Etape titre="Scalp ou Collection ?" />
          <Etape titre="Choisis ton article">Son type, sa langue, sa série, son produit.</Etape>
          <Etape titre="Quantité, prix, date, source">Le prix est celui d&apos;un seul article.</Etape>
        </Etapes>
        <Questions>
          <Question titre="Mon produit n'existe pas">
            Appuie sur <Nom>Nouveau produit</Nom>, au-dessus du champ.
          </Question>
          <Question titre="J'ai tiré la carte d'un booster">
            Choisis <Nom>Ouverte d&apos;un booster</Nom> : elle compte à 0 €, car tu as déjà payé le booster.
          </Question>
          <Question titre="Ma carte est gradée">
            Choisis <Nom>Gradée</Nom>, puis la société et la note. Le prix de la gradation s&apos;ajoute au prix de la carte.
            Pour retrouver toutes tes cartes gradées, tape « gradée » dans la recherche du stock.
          </Question>
          <Question titre="Mon article est anglais ou japonais">
            Change la <Nom>Langue</Nom>. En japonais, la liste montre les extensions japonaises ; leurs cartes ont un nom
            anglais, mais tu peux aussi les chercher en français.
          </Question>
          <Question titre="Je veux mettre ma propre photo">
            <Nom>Ma photo</Nom> ouvre ton appareil photo ou ta galerie. <Nom>Catalogue</Nom> propose les images de la série.
          </Question>
        </Questions>
        <Ouvrir href={NEW_OPERATION_HREF}>Ajouter un achat</Ouvrir>
      </>
    ),
  },
  {
    titre: "Enregistrer une vente",
    resume: "Et voir ce que tu as gagné",
    contenu: (
      <>
        <DemoVente />
        <Etapes>
          <Etape titre="Ouvre l'article dans Stock" />
          <Etape titre="Appuie sur Vendre">La vente est déjà pré-remplie.</Etape>
          <Etape titre="Indique le prix et la quantité" />
          <Etape titre="Vérifie le bénéfice, puis enregistre" />
        </Etapes>
        <Questions>
          <Question titre="C'est quoi, les « Achats liés » ?">
            Les achats d&apos;où viennent les articles vendus. L&apos;app prend les plus anciens d&apos;abord ; tu peux changer
            à la main.
          </Question>
          <Question titre="Aucun achat n'est proposé">
            Le flux, le produit, la langue et la série doivent être les mêmes qu&apos;à l&apos;achat, et la vente ne peut pas être datée
            avant. Pour une carte, vérifie aussi le nom et la gradation.
          </Question>
          <Question titre="Je n'ai jamais noté l'achat">
            Tu peux vendre quand même : tout le prix de vente compte alors en bénéfice.
          </Question>
        </Questions>
        <Ouvrir href="/stock">Choisir un article à vendre</Ouvrir>
      </>
    ),
  },
  {
    titre: "Stock",
    resume: "Tout ce que tu possèdes encore",
    contenu: (
      <>
        <DemoOuverture />
        <Questions>
          <Question titre="Retrouver un article">
            Filtre par flux ou par type, cherche un nom, ou trie par date ou par prix.
          </Question>
          <Question titre="Voir combien je l'ai payé">
            Touche l&apos;article : tu vois chacun de ses achats, avec la date et le prix.
          </Question>
          <Question titre="Le petit prix en vert ou en rouge">
            C&apos;est le prix du marché de ton article. Tout est expliqué dans la partie <Nom>Prix du marché</Nom>.
          </Question>
          <Question titre="Je ne vois pas le bouton Ouvrir">
            Il existe seulement pour les scellés et les boosters achetés en Collection.
          </Question>
          <Question titre="Ajouter les cartes que j'ai tirées">
            Touche <Nom>Ouverts · hors stock</Nom>, puis <Nom>Ajouter les cartes tirées</Nom>.
          </Question>
        </Questions>
        <Ouvrir href="/stock">Voir mon stock</Ouvrir>
      </>
    ),
  },
  {
    titre: "Blocs",
    resume: "Complète tes sets de cartes",
    contenu: (
      <>
        <DemoSet />
        <Etapes>
          <Etape titre="Choisis un bloc, puis une extension" />
          <Etape titre="Va dans l'onglet Set">Tes cartes sont en couleur, les manquantes en gris.</Etape>
          <Etape titre="Appuie sur le + d'une carte">Puis enregistre : elle rejoint ton set.</Etape>
        </Etapes>
        <Questions>
          <Question titre="Voir le prix et l'achat d'une carte">
            Touche une carte que tu as : ses prix du marché, ses achats, et les boutons pour la modifier ou la vendre.
          </Question>
          <Question titre="J'ai déjà tout le set">
            Dans l&apos;onglet <Nom>Set</Nom>, appuie sur <Nom>J&apos;ai tout le set</Nom> : les cartes manquantes
            s&apos;ajoutent d&apos;un coup, à 0 €. Celles que tu avais déjà ne changent pas.
          </Question>
          <Question titre="Je n'ai plus une carte, ou je me suis trompé">
            Appuie sur son <Nom>−</Nom>. Si tu l&apos;avais achetée, l&apos;app te propose d&apos;ouvrir l&apos;achat pour le
            corriger.
          </Question>
          <Question titre="Pourquoi ma carte est à 0 € ?">
            Le <Nom>+</Nom> la note comme tirée d&apos;un booster. Si tu l&apos;as achetée, choisis <Nom>Achetée</Nom> et mets
            son prix.
          </Question>
          <Question titre="« Afficher dans la collection ? »">
            Décochée, la carte compte dans le set mais pas dans ton stock. Pratique pour les communes.
          </Question>
        </Questions>
        <Ouvrir href="/blocs">Voir les blocs</Ouvrir>
      </>
    ),
  },
  {
    titre: "Prix du marché",
    resume: "Combien valent tes articles aujourd'hui",
    contenu: (
      <>
        <DemoPrix />
        <p>
          <span className="font-medium text-success">Vert</span> : ça vaut plus que ton prix d&apos;achat.{" "}
          <span className="font-medium text-loss">Rouge</span> : ça vaut moins. Gris : même valeur, ou pas encore de prix.
        </p>
        <Etapes>
          <Etape titre="Rien à faire : l'app cherche les prix">Chaque matin, entre 8 h et 11 h.</Etape>
          <Etape titre="Regarde le petit prix">
            Dans <Nom>Stock</Nom>, sous ton prix d&apos;achat. Dans un set, en haut à gauche de la carte.
          </Etape>
          <Etape titre="Touche l'article pour le détail">
            Tu vois l&apos;annonce française la moins chère, la tendance toutes langues, les ventes eBay françaises et la date
            du prix.
          </Etape>
        </Etapes>
        <Questions>
          <Question titre="Quel prix est affiché ?">
            Article français : l&apos;annonce française la moins chère sur Cardmarket. Carte anglaise ou japonaise : la tendance
            Cardmarket, toutes langues mélangées. Choisis donc bien la langue quand tu ajoutes une carte.
          </Question>
          <Question titre="Pourquoi mon article n'a pas de prix ?">
            S&apos;il est nouveau, attends les prochains matins : l&apos;app cherche un nombre limité d&apos;articles par jour et
            par mois, les plus chers de vos stocks d&apos;abord. Certaines petites cartes peuvent donc rester sans prix.
          </Question>
          <Question titre="Et si le prix n'arrive toujours pas ?">
            Pour une carte, touche-la, puis <Nom>Modifier</Nom> : vérifie son extension et choisis sa photo dans le catalogue.
            Un lot de plusieurs cartes, un scellé anglais ou japonais, un article Autre ou Random n&apos;a jamais de prix.
          </Question>
          <Question titre="Et une carte gradée ?">
            Tu écris sa valeur toi-même : touche la carte, regarde <Nom>Voir les ventes eBay</Nom>, note le montant, puis{" "}
            <Nom>OK</Nom>. Pense à la mettre à jour de temps en temps.
          </Question>
          <Question titre="C'est quoi, « Valeur de ma collection » ?">
            Sur l&apos;accueil, la courbe suit tes articles Collection encore en stock : au prix d&apos;achat au début, puis au prix
            du marché. Un article sans prix compte à son prix d&apos;achat. Le Scalp et les articles ouverts n&apos;y sont pas.
          </Question>
          <Question titre="Ça change mon bénéfice ?">
            Non. Ton bénéfice et ton niveau comptent seulement tes vraies ventes. Le prix du marché est une indication, pas une
            garantie de vendre à ce prix.
          </Question>
        </Questions>
        <Ouvrir href="/stock">Voir mes prix</Ouvrir>
      </>
    ),
  },
  {
    titre: "Prix visé",
    resume: "Savoir quand vendre",
    contenu: (
      <>
        <DemoPrixVise />
        <p>Dis à l&apos;app à combien tu veux vendre un article. Elle te le montre quand le prix du marché y arrive.</p>
        <Etapes>
          <Etape titre="Touche un article dans Stock" />
          <Etape titre="Écris ton prix à côté de la fusée">Puis <Nom>OK</Nom>. C&apos;est le prix d&apos;un seul article.</Etape>
          <Etape titre="Attends que ça monte">Ton prix visé s&apos;affiche en gris sur la tuile de l&apos;article.</Etape>
          <Etape titre="Prix atteint !">
            La tuile devient dorée et un encadré apparaît sur l&apos;accueil. À toi de voir si tu vends.
          </Etape>
        </Etapes>
        <Questions>
          <Question titre="Voir où en sont mes prix visés">
            Dans <Nom>Stock</Nom>, appuie sur la fusée à droite, au-dessus de la recherche. Elle apparaît dès que tu as mis un prix
            visé. Tu vois ce qu&apos;il manque à chaque article, et les prix atteints sont en premier.
          </Question>
          <Question titre="Changer ou enlever mon prix visé">
            Touche l&apos;article, puis écris un autre prix ou appuie sur <Nom>Effacer</Nom>.
          </Question>
          <Question titre="Je reçois une notification ?">
            Non, regarde l&apos;accueil. Les prix du marché changent une fois par jour, le matin.
          </Question>
          <Question titre="Et si mon article n'a pas de prix du marché ?">
            Tu peux noter ton prix visé, mais l&apos;app ne pourra pas te prévenir. Pour une carte gradée, elle compare avec la
            valeur que tu as écrite toi-même.
          </Question>
        </Questions>
        <Ouvrir href="/stock">Choisir un article</Ouvrir>
      </>
    ),
  },
  {
    titre: "Historique",
    resume: "Retrouve et corrige tes opérations",
    contenu: (
      <>
        <DemoHistorique />
        <Questions>
          <Question titre="J'ai fait une erreur">
            Touche l&apos;opération, puis <Nom>Modifier</Nom>. Le stock et le bénéfice se recalculent.
          </Question>
          <Question titre="Supprimer une vente">Ses articles liés retournent dans ton stock.</Question>
          <Question titre="Je ne peux pas supprimer un achat">
            Il est lié à des ventes : supprime d&apos;abord ces ventes.
          </Question>
        </Questions>
        <Ouvrir href="/historique">Voir mon historique</Ouvrir>
      </>
    ),
  },
  {
    titre: "Dashboard",
    resume: "Comprends tes chiffres d'un coup d'œil",
    contenu: (
      <>
        <DemoDashboard />
        <Questions>
          <Question titre="Comment est calculé le bénéfice ?">
            Tes ventes, moins ce que t&apos;avaient coûté les articles vendus.
          </Question>
          <Question titre="C'est quoi, le « Non vendu » ?">
            L&apos;argent encore dans tes articles ouverts ou restants. En vert : la part déjà couverte par ton bénéfice.
          </Question>
          <Question titre="ROI ventes ou ROI global ?">
            <Nom>ROI ventes</Nom> compare ton bénéfice au coût des articles vendus. <Nom>ROI global</Nom> le compare à toutes
            tes dépenses. +20 % = 20 € gagnés pour 100 € dépensés.
          </Question>
          <Question titre="Changer de période">
            Choisis semaine, mois, année ou tout, sous les onglets Total, Scalp et Collection.
          </Question>
        </Questions>
        <Ouvrir href="/dashboard">Voir mes stats</Ouvrir>
      </>
    ),
  },
  {
    titre: "Random",
    resume: "Vends aussi autre chose que du Pokémon",
    contenu: (
      <>
        <p>
          <span className="font-medium text-random">Random</span> sert à suivre l&apos;achat-revente d&apos;objets sans
          rapport avec Pokémon : un vélo, une console, des vêtements… C&apos;est facultatif, et éteint au départ.
        </p>
        <DemoRandom />
        <Etapes>
          <Etape titre="Active Random">
            Dans <Nom>Profil</Nom>, sous ton niveau.
          </Etape>
          <Etape titre="Ajoute un objet">
            Appuie sur <Nom>+</Nom>, choisis <Nom>Random</Nom>, puis écris son nom, la quantité, le prix, la date et la source.
          </Etape>
          <Etape titre="Revends-le">
            Touche l&apos;objet dans <Nom>Stock</Nom>, puis <Nom>Vendre</Nom>. Le bénéfice se calcule tout seul.
          </Etape>
        </Etapes>
        <Questions>
          <Question titre="Pourquoi je ne peux pas désactiver Random ?">
            Il reste au moins un achat ou une vente Random dans ton historique. Si Random disparaissait, ces opérations
            compteraient toujours dans ton total, mais tu n&apos;aurais plus d&apos;onglet pour les retrouver.
          </Question>
          <Question titre="Comment le désactiver quand même ?">
            Dans <Nom>Historique</Nom>, onglet <Nom>Random</Nom>, supprime d&apos;abord les ventes, puis les achats.
            L&apos;interrupteur se débloque. Attention : leur bénéfice disparaît aussi de tes chiffres.
          </Question>
          <Question titre="Random compte dans mon bénéfice ?">
            Oui, dans ton total et dans ton niveau. L&apos;onglet <Nom>Random</Nom> du dashboard montre ses chiffres à part.
          </Question>
          <Question titre="Je veux voir le graphique sans Random">
            Dans <Nom>Dashboard</Nom>, onglet <Nom>Total</Nom>, touche l&apos;interrupteur <Nom>Avec Random</Nom> au-dessus du
            graphique. Les autres chiffres ne changent pas.
          </Question>
          <Question titre="Quelle différence avec le type «&nbsp;Autre&nbsp;»&nbsp;?">
            <Nom>Autre</Nom> est pour un article Pokémon qui n&apos;est ni une carte, ni un scellé, ni un booster (un classeur, par
            exemple). <Nom>Random</Nom> est pour tout le reste.
          </Question>
        </Questions>
        <Ouvrir href="/profil">Activer Random</Ouvrir>
      </>
    ),
  },
  {
    titre: "Profil",
    resume: "Ton niveau, ton compte et ton widget",
    contenu: (
      <>
        <Questions>
          <Question titre="Que faire dans Profil ?">Changer ton pseudo ou ton mot de passe, activer la catégorie Random, choisir la couleur du fond, installer le widget iPhone, et te déconnecter.</Question>
          <Question titre="Comment monter de niveau ?">
            Avec ton bénéfice total, toutes catégories ensemble : 10 € pour Magicarpe, jusqu&apos;à 5 000 € pour Arceus.
            Touche l&apos;encadré de ton niveau pour voir les {RANKS.length}.
          </Question>
          <Question titre="Les autres voient mes opérations ?">Non, elles sont privées.</Question>
        </Questions>
        <Ouvrir href="/profil">Mon profil</Ouvrir>
      </>
    ),
  },
  { titre: "Widget iPhone", resume: "Tes chiffres sur l'écran d'accueil", contenu: <WidgetContenu /> },
];

export default function GuidePage() {
  return (
    <div className="max-w-3xl">
      <PageHeader title="Guide débutant" description="Touche une partie, puis essaie : les exemples ne changent rien à tes données." />
      <div className="flex flex-col gap-3">
        {PARTIES.map(({ titre, resume, contenu }, i) => (
          <GuidePartie key={titre} numero={i + 1} titre={titre} resume={resume}>
            {contenu}
          </GuidePartie>
        ))}
      </div>
    </div>
  );
}
