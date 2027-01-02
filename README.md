<p align="center">
  <img src="poke-scalp/public/logo-grand.webp" alt="Logo PokeScalp" width="180">
</p>

# PokeScalp

Application web pour suivre ses achats et ses ventes d'articles Pokémon : ce qu'on a payé, ce qu'il reste en stock et ce
qu'on a réellement gagné.

Elle sépare deux usages, appelés « flux » : le **Scalp** (acheter pour revendre) et la **Collection** (acheter pour garder).
Un article acheté dans un flux ne peut pas être vendu dans l'autre, donc les chiffres ne se mélangent pas.

Site : [poke-scalp.vercel.app](https://poke-scalp.vercel.app)

## Sommaire

- [Achats et ventes](#achats-et-ventes)
- [Scan des cartes](#scan-des-cartes)
- [Stock](#stock)
- [Blocs et sets](#blocs-et-sets)
- [Prix du marché](#prix-du-marché)
- [Accueil et dashboard](#accueil-et-dashboard)
- [Historique](#historique)
- [Catégorie Random](#catégorie-random)
- [Niveaux](#niveaux)
- [Amis et duel](#amis-et-duel)
- [Compte et personnalisation](#compte-et-personnalisation)
- [Installation et widget iPhone](#installation-et-widget-iphone)
- [Administration](#administration)
- [Technique](#technique)

## Achats et ventes

**Articles pris en charge**

- Scellés (ETB, display, coffret), boosters, cartes, et « Autre » pour le reste (un classeur, par exemple).
- Versions française, anglaise et japonaise.
- Cartes brutes ou gradées : PSA, PCA, CCC ou CollectAura, avec la note. Le prix de la gradation s'ajoute au prix de la carte.
- Cartes tirées d'un booster : leur prix se calcule tout seul, en divisant ce qui a été ouvert dans l'extension par le
  nombre de cartes de booster. Il baisse à chaque carte ajoutée, monte à chaque ouverture, et ne compte jamais deux fois dans
  les dépenses. En dessous de 5 cartes notées par article ouvert, la carte reste à 0 €.
- Rien d'ouvert dans l'extension de la carte (une promo, par exemple), ou trop peu de cartes notées : on choisit l'article ouvert dont elle vient.
- Ce prix est indicatif : il s'affiche dans une pastille en pointillés, à ne pas confondre avec un prix payé, et
  ne compte pas dans le prix d'achat de la collection. Le gain, lui, enlève ce qui a été ouvert.

**Saisie**

- En trois étapes : le type d'article, puis lequel, puis le prix.
- Recherche du produit par extension. Un produit absent de la liste peut être créé depuis le formulaire.
- Quantité, prix unitaire, date et source : Vinted, RMP, eBay, Leboncoin, boutique, etc., ou une source
  écrite par l'utilisateur, visible par lui seul.
- Photo prise avec le téléphone, choisie dans la galerie, ou reprise du catalogue de l'extension.

**Ventes**

- Vente lancée depuis un article du stock : le formulaire est déjà rempli et l'achat déjà relié. Il reste à mettre le prix, la
  date et la source, et le bénéfice s'affiche tout de suite.
- Vente de plusieurs articles à la fois : une date et une source pour tous, un prix par article.
- Chaque vente est liée aux achats dont elle provient. Les plus anciens sont pris en premier, et le choix reste modifiable.
- Le bénéfice est donc calculé vente par vente, sur le vrai prix d'achat et non sur une moyenne.

## Scan des cartes

Une IA lit le nom et le numéro de la carte, avec l'appareil photo ou depuis une photo de la galerie. L'app la retrouve ensuite
dans le catalogue.

- **Ajouter une carte** : la fiche se remplit toute seule, et la photo scannée devient celle de l'article.
- **Prix rapide** (icône de scan à côté du menu, sur téléphone) : le prix approximatif de la carte s'affiche, sans rien
  ajouter. Pratique en brocante : la caméra reste ouverte d'une carte à l'autre, les dernières cartes vues restent affichées, et
  celle qu'on achète s'ajoute en Scalp ou en Collection. Ce prix est la tendance Cardmarket, toutes langues confondues.

210 scans par jour, partagés entre tous les utilisateurs. Si l'IA est débordée, un minuteur indique quand réessayer.

## Stock

- Tous les articles encore possédés, avec la valeur totale au prix d'achat.
- Filtres par flux et par type (rien de choisi : tout est affiché), recherche par nom, carte ou extension. Taper « gradée » affiche les cartes gradées.
- Tri par date ou par prix. L'ordre choisi est conservé sur l'appareil.
- Fiche d'un article : chacun de ses achats avec sa date et son prix, et les raccourcis pour vendre ou modifier.
- Sélection de plusieurs articles, pour les vendre ensemble ou créer une annonce : on met un prix souhaité par article, et l'app
  prépare le texte à copier (nom, numéro, langue, gradation, prix). Le prix d'achat n'y figure jamais.
- Point d'exclamation sur les articles dont le prix ne peut pas être cherché (série absente, carte non reconnue), avec
  l'explication dans la fiche.
- Ouverture d'un scellé ou d'un booster de la Collection : il quitte le stock, et les cartes tirées peuvent être ajoutées
  dans la foulée. Une ouverture peut être annulée.
- Case « Cartes non affichées » : elle montre les cartes gardées seulement dans le set, à la place du stock, avec leur valeur
  (part des boosters ouverts comprise).

## Blocs et sets

- Les extensions classées par bloc, des premières séries Wizards à Méga-Évolution, avec une liste à part pour le Japon.
- Pour chaque extension, son stock (présenté comme la page Stock) et la liste des cartes du set : en couleur celles qu'on
  a, en gris celles qui manquent.
- Tri par rareté : un bouton par symbole imprimé sur les cartes (rond, losange, étoiles), de la plus courante à la plus
  rare, tous visibles sans défiler, plusieurs à la fois si on veut (raretés données par TCGplayer).
- Ajout et retrait d'une carte directement depuis le set. La dernière date utilisée est proposée à l'ajout suivant, tant que
  l'app reste ouverte.
- « J'ai tout le set » ajoute d'un coup les cartes manquantes, comme tirées de boosters.
- Une carte peut compter dans le set sans apparaître dans le stock, ce qui évite de le remplir de communes.

## Prix du marché

- Relevé automatique chaque matin pour les articles en stock.
- Articles français : annonce française la moins chère sur Cardmarket. Pour une carte sans annonce récente ou à quelques
  centimes, la tendance toutes langues, précédée de « ≈ ».
- Cartes anglaises et japonaises : tendance Cardmarket, toutes langues confondues.
- Cartes gradées et articles sans prix en ligne : valeur saisie à la main, avec un lien vers les ventes eBay pour se repérer.
- Prix visé sur chaque article : l'accueil et la page Stock signalent ceux dont le prix du marché l'a atteint.
  Une fusée au-dessus de la recherche du stock n'affiche que ces articles, avec ce qu'il manque à chacun.
- Notifications (facultatives, par appareil) : le matin, quand un article atteint son prix visé, et à chaque demande d'ami.
- Sur chaque article, le prix s'affiche en vert au-dessus du prix d'achat, en rouge en dessous, en orange s'il
  est entre les prix de deux exemplaires, et en gris s'il est identique ou encore inconnu. La date du dernier relevé est indiquée dans la fiche.

Limites : le nombre de recherches par jour et par mois est plafonné, donc un nouvel article peut attendre quelques jours et
certaines cartes peu chères rester sans prix. Les lots de cartes, les scellés anglais ou japonais et les articles « Autre »
ou Random n'en ont jamais : sauf pour Random, on peut écrire la valeur soi-même.

## Accueil et dashboard

**Accueil**

- En haut, les demandes d'amis reçues et les articles qui ont atteint leur prix visé.
- Bilan rapide : bénéfice et argent encore immobilisé, par flux.
- Niveau actuel et progression vers le suivant.
- Courbe de la valeur de la collection, au prix du marché. Avant le premier relevé de prix, un article acheté y vaut son prix
  d'achat, et une carte de booster sa part de ce qui a été ouvert.

**Dashboard**

- Affichage par semaine, mois, 12 derniers mois, année ou depuis le début, pour chaque flux ou au total.
- Dépenses réparties entre vendu, ouvert et restant.
- Ventes, bénéfice et stock actuel, avec le détail du stock par catégorie.
- Sous le bénéfice, ce qu'il reste une fois les abonnements payés.
- ROI des ventes (bénéfice par rapport au coût des articles vendus) et ROI global (par rapport à toutes les dépenses).
- Graphique des dépenses, des ventes et du bénéfice dans le temps.
- Courbe de la valeur de la collection, la même que sur l'accueil.

**Abonnements**

- Ce que l'utilisateur paie chaque mois pour ses achats (un Discord par exemple) : nom, prix par mois, premier paiement et
  date de fin.
- Nom choisi dans une liste (PokeCop, avec son prix de 25 € rempli tout seul, et ceux déjà ajoutés) ou écrit librement.
- Comptés tout seuls chaque mois, dans le dashboard seulement : le stock, le bénéfice des ventes, les niveaux, le duel et le
  widget ne changent pas.
- Visibles par l'utilisateur seul.

## Historique

- Toutes les opérations, filtrables par flux, par achat ou vente et par période, avec une recherche (article, carte,
  extension ou source).
- Modification et suppression. Le stock et le bénéfice se recalculent.
- Supprimer une vente remet ses articles en stock. Un achat lié à des ventes ne peut pas être supprimé avant elles.

## Catégorie Random

Une catégorie facultative pour l'achat-revente d'objets sans rapport avec Pokémon : un vélo, une console, des vêtements. Elle
s'active dans le profil et dispose de ses propres onglets. Son bénéfice compte dans le total, et le graphique du dashboard
peut l'inclure ou non.

## Niveaux

Le bénéfice total, tous flux confondus, débloque un des 13 niveaux.

| Niveau | Bénéfice | Niveau | Bénéfice |
| --- | ---: | --- | ---: |
| Magicarpe | 10 € | Lugia | 1 000 € |
| Pikachu | 25 € | Rayquaza | 1 500 € |
| Évoli | 50 € | Dialga | 2 000 € |
| Ectoplasma | 100 € | Giratina | 3 000 € |
| Lucario | 200 € | Palkia | 4 000 € |
| Dracaufeu | 400 € | Arceus | 5 000 € |
| Mewtwo | 700 € | | |

## Amis et duel

- On choisit quelqu'un dans la liste des utilisateurs, et il accepte ou refuse la demande, qui s'affiche en haut de son accueil.
- Duel : ses statistiques face à celles d'un ami, sur le mois, les 12 derniers mois ou depuis le début. Bénéfice, marge, articles
  vendus, meilleure vente et valeur de la collection rapportent chacun un point.
- Chaque joueur est représenté par le Pokémon de son niveau, entouré d'une aura de sa couleur.
- Un ami voit seulement ces statistiques et le niveau. Le stock, l'historique et les prix d'achat restent privés.

## Compte et personnalisation

- Inscription par email avec lien de confirmation, et réinitialisation du mot de passe.
- À la première connexion : choix du pseudo, de la couleur de l'app et de la catégorie Random, puis courte visite vers le
  guide.
- Trois couleurs de fond : bleu nuit, pétrole et violet.
- Pseudo et mot de passe modifiables à tout moment.
- Guide intégré, avec des exemples faits des vrais écrans de l'app.
- Page « Nouveautés » : toutes les versions de l'app, jour par jour, avec les grandes versions (V1, V2) mises en avant.
- Après un ajout, une modification ou un rechargement, la page se rouvre là où on l'avait laissée.

## Installation et widget iPhone

L'app s'utilise dans le navigateur, sur téléphone comme sur ordinateur. Elle peut aussi être ajoutée à l'écran d'accueil et
s'ouvre alors en plein écran.

Un widget iPhone, via l'app gratuite [Scriptable](https://scriptable.app), affiche le bénéfice des 12 derniers mois face à ce qui n'est
pas encore vendu :

- vues Total, Scalp, Collection ou Random ;
- petit, moyen et grand formats, et écran verrouillé ;
- accès par un jeton personnel en lecture seule, qu'on peut désactiver depuis le profil.

## Administration

Une page réservée aux administrateurs permet de :

- valider, renommer, fusionner ou supprimer les articles « Autre » créés par les utilisateurs ;
- suivre le relevé des prix et le lancer à la main.

## Technique

| | |
| --- | --- |
| Application | Next.js 16 (App Router), React 19, TypeScript |
| Interface | Tailwind CSS 4, shadcn/ui, Recharts |
| Données | Supabase : PostgreSQL, authentification et stockage des photos |
| Validation | Zod, côté navigateur et côté serveur |
| Scan des cartes | Modèle Qwen chez Groq, ou Cloudflare Workers AI en secours |
| Hébergement | Vercel |

Le code est dans [`poke-scalp/`](poke-scalp). Pour le lancer en local, il faut [pnpm](https://pnpm.io) et un projet Supabase :

```bash
cd poke-scalp
pnpm install
cp .env.example .env.local   # à compléter avec l'URL et la clé publique Supabase
pnpm dev
```

La configuration de la base et l'architecture sont décrites dans le [README technique](poke-scalp/README.md).

---

Projet personnel, sans lien avec Nintendo, Creatures, GAME FREAK ou The Pokémon Company.
