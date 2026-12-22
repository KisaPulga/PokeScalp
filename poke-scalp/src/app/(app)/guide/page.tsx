import type { ReactNode } from "react";
import { Astuce, Etapes, GuidePartie, Nom, Ouvrir, Points, Sujet } from "@/components/guide/guide-partie";
import { PageHeader } from "@/components/layout/page-header";
import { WidgetGuide } from "@/components/widgets/widget-guide";
import { NEW_OPERATION_HREF } from "@/lib/navigation";

// Une partie par onglet, dans l'ordre où on découvre l'app. Le numéro vient de la place dans la liste.
const PARTIES: { titre: string; resume: string; contenu: ReactNode }[] = [
  {
    titre: "Comprendre PokeScalp",
    resume: "Le principe, scalp et collection",
    contenu: (
      <>
        <p>
          PokeScalp garde la trace de chaque article : ce que tu as payé, ce qu&apos;il te reste et ce que tu as vraiment
          gagné en revendant.
        </p>
        <Etapes>
          <li>Tu enregistres tes achats : ils rejoignent ton stock.</li>
          <li>Tu enregistres tes ventes, reliées aux achats correspondants.</li>
          <li>L&apos;app calcule ton bénéfice avec le vrai prix d&apos;achat, jamais un prix moyen.</li>
        </Etapes>
        <Sujet titre="Scalp ou Collection ?">
          <Points>
            <li>
              <Nom>Scalp</Nom> : ce que tu achètes pour le revendre.
            </li>
            <li>
              <Nom>Collection</Nom> : ce que tu gardes pour toi.
            </li>
          </Points>
          <p>Les deux sont toujours séparés : une vente Scalp ne peut pas utiliser un achat Collection.</p>
        </Sujet>
        <Sujet titre="Où sont les onglets sur téléphone ?">
          <p>
            Accueil, Stock, Historique et Dashboard sont en bas de l&apos;écran, avec le bouton <Nom>+</Nom> au milieu.
            Blocs, Profil et ce guide sont dans le menu en haut à droite.
          </p>
        </Sujet>
      </>
    ),
  },
  {
    titre: "Ajouter un achat",
    resume: "Le bouton +, pour remplir ton stock",
    contenu: (
      <>
        <Etapes>
          <li>
            Appuie sur <Nom>+</Nom> (ou <Nom>Nouvelle opération</Nom> sur ordinateur) et choisis <Nom>Achat</Nom>.
          </li>
          <li>
            Choisis le flux : <Nom>Scalp</Nom> ou <Nom>Collection</Nom>.
          </li>
          <li>Choisis le type d&apos;article (scellé, booster, carte ou autre), puis la série et le produit.</li>
          <li>Indique la quantité, le prix pour un seul article, la date et la source.</li>
          <li>
            Appuie sur <Nom>Enregistrer</Nom>.
          </li>
        </Etapes>
        <Sujet titre="Le produit n'existe pas">
          <p>
            Appuie sur <Nom>Nouveau produit</Nom> au-dessus du champ. Avec le type <Nom>Autre</Nom>, écris directement le
            nom de ton article.
          </p>
        </Sujet>
        <Sujet titre="Ajouter une carte">
          <Points>
            <li>Écris son nom, ou choisis sa photo dans le catalogue : le nom se remplit tout seul.</li>
            <li>
              Carte gradée : indique la société, la note et le prix de la gradation, qui s&apos;ajoute au prix de la carte.
            </li>
            <li>
              Carte tirée d&apos;un booster : choisis <Nom>Ouverte d&apos;un booster</Nom>. Elle compte à 0 €, car tu as déjà
              payé le booster.
            </li>
          </Points>
        </Sujet>
        <Sujet titre="Ajouter une photo">
          <p>
            <Nom>Ma photo</Nom> ouvre ton appareil photo ou ta galerie. <Nom>Catalogue</Nom> propose les images de la série
            choisie.
          </p>
        </Sujet>
        <Ouvrir href={NEW_OPERATION_HREF}>Ajouter une opération</Ouvrir>
      </>
    ),
  },
  {
    titre: "Enregistrer une vente",
    resume: "Vendre un article et voir ton bénéfice",
    contenu: (
      <>
        <Etapes>
          <li>
            Dans <Nom>Stock</Nom>, ouvre l&apos;article et appuie sur <Nom>Vendre</Nom> : la vente est déjà pré-remplie.
          </li>
          <li>Indique la quantité, le prix de vente pour un seul article, la date et la source.</li>
          <li>
            Vérifie les <Nom>Achats liés</Nom> et le bénéfice affiché, puis enregistre.
          </li>
        </Etapes>
        <p>
          Tu peux aussi passer par <Nom>+</Nom>, puis <Nom>Vente</Nom>.
        </p>
        <Sujet titre="C'est quoi, les achats liés ?">
          <p>
            Ce sont les achats d&apos;où viennent les articles vendus. L&apos;app propose les plus anciens d&apos;abord ; tu
            peux changer les quantités à la main.
          </p>
          <p>
            Exemple : tu achètes 5 boosters à 10 € et tu en vends 2 à 15 €. Ton bénéfice est de 10 €, et il t&apos;en reste
            3 en stock.
          </p>
        </Sujet>
        <Sujet titre="Aucun achat n'est proposé">
          <p>
            Vérifie que le flux, le produit et la série sont les mêmes qu&apos;à l&apos;achat, et que la vente n&apos;est pas
            datée avant lui. Pour une carte, le nom et la gradation doivent aussi être identiques.
          </p>
        </Sujet>
        <Astuce>
          Tu peux vendre sans achat lié (cadeau, carte tirée d&apos;un booster). Tout le prix de vente compte alors en
          bénéfice.
        </Astuce>
      </>
    ),
  },
  {
    titre: "Stock",
    resume: "Ce que tu possèdes encore",
    contenu: (
      <>
        <p>Tous tes articles non vendus, avec leur valeur au prix où tu les as achetés.</p>
        <Sujet titre="Retrouver un article">
          <Points>
            <li>
              Choisis <Nom>Tout</Nom>, <Nom>Scalp</Nom> ou <Nom>Collection</Nom>.
            </li>
            <li>Touche un type d&apos;article pour le masquer ou l&apos;afficher.</li>
            <li>Cherche un nom ou une série, ou trie par date ou par prix.</li>
          </Points>
        </Sujet>
        <Sujet titre="Voir le détail d'un article">
          <p>
            Touche-le : tu vois chacun de ses achats. De là, tu peux le vendre. S&apos;il vient d&apos;un seul achat, tu peux
            aussi le modifier.
          </p>
        </Sujet>
        <Sujet titre="Ouvrir un scellé ou un booster">
          <Etapes>
            <li>
              Touche l&apos;article, puis <Nom>Ouvrir</Nom> à côté de l&apos;achat concerné. C&apos;est possible seulement en
              Collection.
            </li>
            <li>Il sort du stock, mais son prix reste compté dans tes dépenses.</li>
            <li>
              Retrouve-le dans <Nom>Ouverts · hors stock</Nom>. Tu peux y ajouter les cartes tirées, ou le remettre en
              stock.
            </li>
          </Etapes>
        </Sujet>
        <Ouvrir href="/stock">Voir le stock</Ouvrir>
      </>
    ),
  },
  {
    titre: "Blocs",
    resume: "Les extensions et tes sets de cartes",
    contenu: (
      <>
        <p>
          Toutes les extensions Pokémon, rangées par bloc, de la plus récente à la plus ancienne. Touche un bloc, puis une
          extension, pour voir ton stock et ton historique de cette extension.
        </p>
        <Sujet titre="Compléter un set">
          <Etapes>
            <li>
              Dans une extension, choisis l&apos;onglet <Nom>Set</Nom> : tes cartes sont en couleur, les manquantes en gris.
            </li>
            <li>
              Appuie sur le <Nom>+</Nom> d&apos;une carte pour l&apos;ajouter.
            </li>
            <li>
              Elle est notée comme tirée d&apos;un booster, à 0 €. Si tu l&apos;as achetée, choisis <Nom>Achetée</Nom> et
              indique son prix.
            </li>
          </Etapes>
        </Sujet>
        <Sujet titre="« Afficher dans la collection ? »">
          <p>
            Décochée, la carte compte dans le set mais n&apos;apparaît pas dans ton stock Collection. Pratique pour les cartes
            communes de ton classeur.
          </p>
        </Sujet>
        <Ouvrir href="/blocs">Voir les blocs</Ouvrir>
      </>
    ),
  },
  {
    titre: "Historique",
    resume: "Retrouver, modifier ou supprimer",
    contenu: (
      <>
        <p>
          Tous tes achats et ventes, du plus récent au plus ancien. Filtre par flux, par type ou par période, ou cherche un
          article.
        </p>
        <Sujet titre="Corriger une erreur">
          <Etapes>
            <li>Touche l&apos;opération pour ouvrir sa page.</li>
            <li>
              Appuie sur <Nom>Modifier</Nom>, corrige, puis enregistre. Le stock et le bénéfice se recalculent.
            </li>
          </Etapes>
        </Sujet>
        <Sujet titre="Supprimer une opération">
          <Points>
            <li>
              <Nom>Une vente</Nom> : ses articles liés retournent dans ton stock.
            </li>
            <li>
              <Nom>Un achat</Nom> : s&apos;il est lié à des ventes, supprime d&apos;abord ces ventes.
            </li>
          </Points>
        </Sujet>
        <Ouvrir href="/historique">Voir l&apos;historique</Ouvrir>
      </>
    ),
  },
  {
    titre: "Dashboard",
    resume: "Tes dépenses, ventes et bénéfices",
    contenu: (
      <>
        <p>
          Choisis d&apos;abord ce que tu veux voir (<Nom>Total</Nom>, <Nom>Scalp</Nom> ou <Nom>Collection</Nom>), puis la
          période : semaine, mois, année ou tout.
        </p>
        <Sujet titre="Lire les chiffres">
          <Points>
            <li>
              <Nom>Dépenses</Nom> : tes achats, répartis entre ce qui est vendu, ouvert ou encore là.
            </li>
            <li>
              <Nom>Non vendu</Nom> : l&apos;argent encore dans tes articles ouverts ou restants. La partie verte est déjà
              couverte par ton bénéfice.
            </li>
            <li>
              <Nom>Bénéfice</Nom> : tes ventes moins le coût d&apos;achat des articles vendus.
            </li>
            <li>
              <Nom>Stock actuel</Nom> et <Nom>Ouvert</Nom> : touche-les pour voir les articles concernés.
            </li>
          </Points>
        </Sujet>
        <Sujet titre="Les deux ROI">
          <Points>
            <li>
              <Nom>ROI ventes</Nom> : ton bénéfice par rapport au coût des articles vendus.
            </li>
            <li>
              <Nom>ROI global</Nom> : ton bénéfice par rapport à toutes tes dépenses de la période.
            </li>
          </Points>
          <p>Exemple : +20 % veut dire 20 € gagnés pour 100 € dépensés.</p>
        </Sujet>
        <Ouvrir href="/dashboard">Voir mes stats</Ouvrir>
      </>
    ),
  },
  {
    titre: "Profil",
    resume: "Ton pseudo et ton mot de passe",
    contenu: (
      <>
        <p>
          Tu peux y changer ton pseudo ou ton mot de passe, et te déconnecter. Tes opérations sont privées : les autres
          joueurs ne les voient pas.
        </p>
        <Ouvrir href="/profil">Mon profil</Ouvrir>
      </>
    ),
  },
  { titre: "Widget iPhone", resume: "Tes chiffres sur l'écran d'accueil", contenu: <WidgetGuide /> },
];

export default function GuidePage() {
  return (
    <div className="max-w-3xl">
      <PageHeader title="Guide débutant" description="Touche une partie pour l'ouvrir." />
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
