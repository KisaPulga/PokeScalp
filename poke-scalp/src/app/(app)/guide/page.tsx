import type { ReactNode } from "react";
import {
  DemoDashboard,
  DemoHistorique,
  DemoOuverture,
  DemoPrincipe,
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
          <div className="rounded-lg border border-primary/40 p-3">
            <p className="font-medium text-primary">Scalp</p>
            <p>Tu achètes pour revendre.</p>
          </div>
          <div className="rounded-lg border border-sky-400/40 p-3">
            <p className="font-medium text-sky-300">Collection</p>
            <p>Tu gardes pour toi.</p>
          </div>
        </div>
        <Questions>
          <Question titre="Je peux mélanger scalp et collection ?">
            Non, les deux restent séparés : une vente Scalp ne peut pas utiliser un achat Collection.
          </Question>
          <Question titre="Et pour vendre autre chose que du Pokémon ?">
            Active la catégorie <span className="font-medium text-violet-300">Random</span> dans ton profil, sous ton niveau.
            Un nom suffit pour ajouter un objet, et son bénéfice compte dans ton total.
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
          <Etape titre="Choisis ton article">Son type, sa série, son produit.</Etape>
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
            Le flux, le produit et la série doivent être les mêmes qu&apos;à l&apos;achat, et la vente ne peut pas être datée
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
    titre: "Profil",
    resume: "Ton niveau, ton compte et ton widget",
    contenu: (
      <>
        <Questions>
          <Question titre="Que faire dans Profil ?">Changer ton pseudo ou ton mot de passe, activer la catégorie Random, installer le widget iPhone, et te déconnecter.</Question>
          <Question titre="Je ne peux pas désactiver Random">
            C&apos;est normal tant qu&apos;il reste un achat ou une vente Random dans ton historique : supprime-les d&apos;abord.
          </Question>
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
