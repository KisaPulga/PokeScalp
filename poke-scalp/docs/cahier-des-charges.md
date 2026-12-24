# PokeScalp — Cahier des charges (référence)

## 1. Stack technique

Next.js (App Router), TypeScript strict, Supabase (PostgreSQL + Auth), Tailwind CSS, shadcn/ui, Lucide React,
Recharts, Zod, React Hook Form, déploiement Vercel. Pas de backend externe supplémentaire.

## 2. Règles de travail

- Séparer composants, services, repositories et server actions ; pas de logique métier dans les composants React.
- TypeScript strict, composants réutilisables, pas de répétition.
- Aucune clé secrète dans le frontend ; variables d'environnement pour Supabase.
- Ne jamais contourner ni désactiver la RLS.
- Gérer les erreurs et les états de chargement.
- Pas de fausses données en production, pas de bouton sans fonctionnalité.
- Ne pas passer à l'étape suivante tant que l'étape actuelle ne fonctionne pas.

## 3. Concept

Application mobile-first de gestion de portefeuille Pokémon : achats, ventes, stock restant, bénéfices, ROI,
statistiques, comparaison entre amis via des groupes.

Deux flux aux fonctionnalités et calculs identiques, séparés dans les stats et affichages :

- **SCALP** : achat-revente, suivi des bénéfices et du ROI.
- **COLLECTION** : articles conservés, suivi de la valeur du stock et de la plus-value.
- Onglet **TOTAL** = somme de tous les flux.

Une vente Scalp ne peut jamais être liée à un achat Collection, et inversement.

**Décision du 2026-12-22 — RANDOM :** troisième flux facultatif, pour l'achat-revente d'objets sans rapport avec Pokémon.
- S'active dans le profil, sous le niveau (`profil.random_actif`, désactivé par défaut). Désactivé, il n'apparaît nulle
  part. Il ne se désactive que s'il n'y a aucune opération Random (règle aussi en base).
- Un nom suffit (`operation.nom_libre`, produit générique « Random ») : ni type, ni série, ni gradation, ni photo du
  catalogue (sa propre photo reste possible). Un objet Random ne s'ouvre pas.
- Même fonctionnement que les autres flux : stock, historique, liens vente/achat, onglet du dashboard et de l'accueil.
- Son bénéfice compte dans le total, donc dans le niveau et le widget. Sur le dashboard Total, un interrupteur affiche le
  graphique avec ou sans Random (les chiffres, eux, comptent toujours Random).
- Badge violet clair ; carte du profil avec un halo violet, deux fois moins lumineux que celui du niveau.
- Une partie du guide débutant lui est consacrée.

## 4. Design

Moderne, professionnel, épuré (dashboard financier / SaaS premium). Fond sombre, cartes légèrement contrastées,
bordures discrètes, coins arrondis, typographie moderne. Vert = bénéfices, rouge = pertes, or `#D4AF37` = éléments
interactifs. **Décision du 2026-12-24 :** charte « Or divin » tirée du nouveau logo (bouclier doré, Arceus) : fond bleu nuit
`#0B0F1E`, cartes `#12182B`, bordures `#1F2A44`, dégradé `#FFD700` → `#D4AF37` (ajout d'une opération, « + », barre du
niveau), texte `#0B0F1E` sur l'or, émeraude `#10B981` pour les bénéfices ; variables dans `src/app/globals.css`. Parfaitement responsive, sans surcharge.

- **Mobile (~390 px)** : utilisation au doigt, tableaux adaptés. **Décision du 2026-12-17 :** barre d'onglets en
  bas (Accueil, Stock, « + » d'ajout au milieu, Historique, Dashboard) à la place du menu burger ; Blocs, Profil,
  Guide débutant, Admin et la déconnexion passent dans le menu du compte (icône en haut à droite).
- **Desktop (~1440 px)** : sidebar fixe à gauche, contenu à droite, dashboard avec plusieurs cartes.

## 5. Authentification (Supabase Auth)

Inscription email + mot de passe, connexion, déconnexion, session par cookies, protection des routes privées,
redirection si non connecté. Profil créé automatiquement à l'inscription. Pseudo unique. L'utilisateur ne peut
jamais modifier lui-même son statut administrateur.

## 6. Modèle de données

- **Profil** : id_user (UUID, PK, réf. auth.users), pseudo (unique), is_admin (bool, false par défaut)
- **Groupe** : id_groupe (UUID), nom, date_creation, code_invitation (unique)
- **Appartenir** : id_user, id_groupe, role (créateur | membre) — PK (id_user, id_groupe)
- **TypeItem** : id_type_item (UUID), libelle, id_parent (nullable). **Décision du 2026-12-05 :** 4 types
  principaux, au singulier — Scellé, Booster, Carte, Autre. Un scellé peut être précisé (ETB, Display, Coffret) : ces
  précisions sont des TypeItem dont id_parent = Scellé, pas des types directs. Stats et filtres utilisent le
  type principal.
- **Bloc** : id_bloc (UUID), nom, ordre (1 = affiché en haut), en_cours, logo_url — génération du JCC
  (Méga-Évolution, Écarlate & Violet… Wizards, McDonald's). **Décision du 2026-12-05 :** 13 blocs et 176 extensions
  chargés d'office (logos et symboles TCGdex) ; Jumbo, Ligue Pokémon, Académie de Combat et Promos non numérotées exclus.
- **Serie** (= extension) : id_serie (UUID), nom (unique), code (ex. PBL, facultatif), id_bloc, date_sortie, nb_cartes,
  logo_url, symbole_url. Blocs et extensions sont affichés du plus récent (en haut) au plus ancien.
  - `operation.id_serie` : série de chaque article (carte, booster, scellé…). Sans choix, celle du produit.
    Une vente n'est liée qu'à des achats de la même série ; le stock distingue un même article de deux séries.
- **Produit** : id_produit (UUID), nom, statut (pending | approved), id_type_item, id_serie (nullable),
  created_by (nullable)
  - Un produit proposé par un utilisateur est `pending` ; seul son créateur peut le voir et l'utiliser.
  - Un admin peut l'approuver ou le fusionner avec un produit existant.
  - **Décision du 2026-12-16 :** onglet « Admin » (visible seulement des admins, page introuvable pour les
    autres) pour les articles du type « Autre » : en attente / validés, avec créateur et nombre d'opérations
    et de joueurs qui les utilisent (fonction `admin_articles_autre`, security definer, vide pour un non-admin).
    Actions : valider (en renommant au besoin), renommer, fusionner dans un article validé, supprimer (seulement
    si personne ne l'utilise).
  - Les cartes ne sont pas cataloguées : produit générique « Carte » (type Carte), nom précis dans `operation.nom_libre`.
- **Gradation** : id_gradation (UUID), libelle — sociétés de gradation (PSA, CCC, PCA, CollectAura), gérées par les admins.
  **Décision du 2026-12-05 :** une opération sur une carte porte `operation.id_gradation` (null = carte loose,
  non gradée). Une vente n'est liée qu'à des achats de la même carte avec la même gradation (loose avec loose,
  PSA avec PSA) ; le stock distingue une même carte loose et gradée.
  **Décision du 2026-12-05 :** une carte gradée porte aussi sa note sur 10 (`note_gradation`, de 1 à 10 par
  demi-point, obligatoire dans le formulaire) et, si la société le propose (`gradation.avec_label`, ex. CCC), un
  `label_gradation` facultatif : Gold Label ou Black Label. Achat et vente liés doivent avoir la même note et le même label.
  **Décision du 2026-12-05 :** l'achat d'une carte gradée porte le prix payé pour la gradation (`prix_gradation`,
  0 par défaut). Il est compris dans `prix_unitaire` (coût réel de la carte pour le stock et le bénéfice) ; le
  formulaire montre les deux montants séparément.
- **Source** : id_source (UUID), libelle, est_plateforme (bool) — ex. Cardmarket, eBay, Vinted, Leboncoin,
  Boutique, RMP, Booster ouvert, Autre
  - **Décision du 2026-12-05 :** une carte achetée en Collection/Scalp peut venir d'un booster ouvert : provenance
    « Ouverte d'un booster » dans le formulaire = source « Booster ouvert », prix unitaire 0, sans saisir prix ni source.
- **Operation** : id_operation (UUID), type_operation (achat | vente), flux (scalp | collection | random),
  quantite (entier > 0), prix_unitaire (numérique), date_operation, id_user, id_produit, id_source,
  nom_libre (nullable). Le prix total n'est pas stocké : `quantite × prix_unitaire`.
  **Décision du 2026-12-05 — photos :** `produit.image_url` (photo du produit) et `operation.image_url` (photo
  choisie pour l'article) ; la photo affichée est celle de l'opération, sinon celle du produit (`image_affichee`
  dans la vue). Seules les images de TCGdex (`assets.tcgdex.net`) et de TCGplayer (`tcgplayer-cdn.tcgplayer.com`)
  sont acceptées (contrainte en base + zod). Chaque série porte ses identifiants de catalogue (`tcgdex_id`,
  `tcgplayer_group_id`) : le formulaire propose les cartes de l'extension (TCGdex, en français si possible) ou ses
  produits scellés (TCGplayer via tcgcsv.com), mis en cache quelques jours côté serveur.
  **Décision du 2026-12-05 — sous-sets :** une extension peut avoir un sous-set de cartes (Collection Classique,
  Galerie de Dresseurs, Coffret Étincelant, Galerie Galaroise…) : `serie.tcgdex_complement` et
  `serie.tcgplayer_complement`. Ses cartes suivent celles de l'extension, sous leur propre titre. Une carte TCGdex
  sans image prend la photo TCGplayer de même nom anglais (même numéro de préférence).
  **Décision du 2026-12-05 — photos des utilisateurs :** chacun peut prendre sa propre photo (téléphone).
  Compressée dans le navigateur (WebP/JPEG, 1000 px et 450 Ko au plus), envoyée seulement avec l'enregistrement de
  l'opération (depuis le 2026-12-23 : une saisie abandonnée ne laisse aucun fichier), rangée dans le bucket
  Supabase Storage privé `photos`, dossier `<id_user>/` (RLS : chacun son dossier). `operation.photo_perso` garde
  le chemin (contrainte : dossier de l'utilisateur) ; affichage par liens signés temporaires. Priorité : photo de
  l'utilisateur, puis photo du catalogue, puis photo du produit. Une photo remplacée ou une opération supprimée
  supprime le fichier.
  **Décision du 2026-12-05 :** l'achat d'une carte peut avoir une seconde photo, celle du dos
  (`operation.photo_perso_dos`, mêmes règles). La tuile du stock montre l'avant ; le détail montre les deux.
- **Lier** : id_operation_vente, id_operation_achat, quantite (entier > 0) — PK (vente, achat)

## 7. Règles métier (côté serveur ET base de données)

Une vente est liée explicitement aux achats correspondants. Jamais de prix moyen : le bénéfice se calcule via
les liens. Exemple : achat 5 × 10 €, vente 2 × 15 € liée → bénéfice 2 × (15 − 10) = 10 €, stock restant 3.

Contraintes sur Lier :

- une vente peut être liée à plusieurs achats, un achat à plusieurs ventes ;
- Σ quantités liées d'une vente ≤ quantité vendue. **Décision du 2026-12-05 (remplace « exactement égale ») :**
  une vente peut être liée partiellement ou pas du tout (articles achetés avant l'app, cadeaux…). La partie non
  liée ne touche pas au stock et est signalée comme « vente sans achat associé ». **Décision du 2026-12-09 :** elle
  compte comme un bénéfice pur (coût 0) : ex. un booster ouvert est une dépense, la vente des cartes tirées est du
  bénéfice ; sur le total, le résultat est exact ;
- Σ quantités liées d'un achat ≤ quantité achetée ;
- même utilisateur, même flux, même produit (et même `nom_libre` pour les cartes) ;
- une vente ne peut pas être antérieure à l'achat ;
- protégé par fonctions SQL / triggers, y compris en cas de requêtes concurrentes.

FIFO : à la création d'une vente, proposer les achats les plus anciens en premier ; liens modifiables à la main.

Ouverture (**décision du 2026-12-05**) : un scellé ou un booster acheté en Collection (jamais une carte, jamais
en Scalp) peut être ouvert à la main, achat par achat (on choisit exactement quel achat / prix on ouvre, et combien).
`operation.quantite_ouverte` : les articles ouverts sortent du stock (quantite_restante = quantité − vendus − ouverts)
mais restent dans les achats et les statistiques. Pas de date d'ouverture. On peut les remettre en stock (« Annuler »).
Plus aucune règle automatique « booster Collection = ouvert » (on peut garder des boosters fermés). Fonction SQL
`ouvrir_achat(id, quantité)` (quantité négative = remettre en stock), vérifiée par les triggers.

Suppression : supprimer une vente supprime ses liens et libère le stock ; un achat lié à des ventes ne peut pas
être supprimé ; une modification d'achat ou de vente recalcule les données concernées.

## 8. Pages

- **Home** (publique) : logo, présentation rapide, boutons Se connecter / S'inscrire.
- **Accueil** (/main) : carte de bienvenue avec trois raccourcis (ajouter une opération, stats, guide), puis l'encadré du
  niveau, puis le bilan : bénéfice total face au non-vendu depuis le début, au choix total, scalp ou collection.
- **Guide débutant** (**décision du 2026-12-22**) : une partie dépliable et numérotée par onglet, plus le widget iPhone.
  Chaque partie : une démo à toucher (fausses données), des étapes courtes, puis les questions repliées.
  À mettre à jour quand un onglet change.
- **Main (prévu)** : dernières opérations (achats et ventes), badge Scalp/Collection, recherche, « + » d'ajout (barre d'onglets sur mobile).
- **Extension** : onglets Tout / Scalp / Collection / Set. Dans Tout / Scalp / Collection, les cartes en stock
  tiennent sur une seule tuile « Cartes » (valeur totale, nombre) qu'on déplie pour les voir (une recherche les montre). Set = toutes les cartes (et sous-sets), en gris si
  absentes du stock, en couleur sinon ; barre de progression (cartes en stock / cartes existantes) ; bouton « + » sur
  chaque carte vers le formulaire d'ajout pré-rempli (provenance « Ouverte d'un booster » par défaut : prix 0, source « Booster ouvert »).
  Case « Afficher dans la collection ? » (**décision du 2026-12-06**, achat d'une carte en Collection,
  `operation.afficher_collection`) : décochée, la carte compte dans l'onglet Set mais n'apparaît pas dans le stock
  (ni dans sa valeur ou ses compteurs). Décochée par défaut pour une carte « Ouverte d'un booster », cochée sinon.
  Les cartes du set principal numérotées par des lettres (Mew R/G/B du 30ᵉ Anniversaire) forment un groupe à part,
  après les sous-sets.
- **Stock** : onglets Scalp / Collection / Tout ; articles en stock avec nom, type, quantité restante, prix d'achat
  associé, valeur totale du stock. Le détail d'un article liste ses achats, chacun avec son bouton « Ouvrir »
  (scellé / booster Collection). Tuile « Ouverts · hors stock » : achats ouverts, « Remettre en stock », lien
  « Ajouter les cartes tirées » vers l'onglet Set de l'extension. « Ouvrir » aussi sur la page d'un achat.
  **Décision du 2026-12-16 :** bouton « Trier » (plus récent / plus ancien / plus cher / moins cher en haut),
  défaut plus récent en haut, mémorisé sur l'appareil. Date = date d'achat (une tuile à plusieurs achats se classe
  par son achat le plus récent, ou le plus ancien) ; prix = valeur affichée sur la tuile.
- **Historique** : onglets Scalp / Collection / Tout, filtres Tout / Achats / Ventes ; recherche, modification,
  suppression, détail d'une opération. **Décision du 2026-12-17 :** filtre de période Semaine / Mois / Année / Tout
  (Tout par défaut), avec les mêmes listes en cascade que le dashboard.
- **Ajouter une opération** : flux, type, produit, type d'article, quantité, prix unitaire, date, source,
  nom libre si nécessaire. Pour une vente : achats disponibles, FIFO proposé, stock disponible affiché.
  Produit inexistant → proposer de le créer en `pending`.
  Type « Autre » (**décision du 2026-12-06**) : pas de produit imposé ; on choisit un article existant ou on écrit
  le sien (« Utiliser « … » », ou directement à l'enregistrement), créé pour l'utilisateur seul, sans badge « en attente ».
  Après l'enregistrement, le bouton Retour ramène à la page d'où le formulaire a été ouvert, jamais au formulaire.
- **Dashboard** : onglets Scalp / Collection / Total ; total acheté, total vendu, stock restant, valeur du stock
  par catégorie, bénéfices, ROI sur les ventes (coûts d'acquisition réellement liés aux quantités vendues),
  ROI sur tous les achats (investissement total) ; graphiques. **Décision du 2026-12-09 :** la carte Dépenses (pleine
  largeur) montre une barre de répartition des achats de la période : Vendu (coût d'achat vendu) + Ouvert + Restant
  (stock ou classeur) = dépenses ; carte « Ouvert » (argent des articles ouverts, hors stock), cliquable : elle
  mène au stock avec la liste des articles ouverts affichée. **Décision du 2026-12-17 :** sous la barre, une jauge
  « Non vendu » (ouvert + restant du flux affiché, en gris) avec en vert la part couverte par le bénéfice de la
  période, toujours tous flux confondus (même en scalp ou collection) ; la part
  « récupérée en revente » de l'ouvert est retirée.
  **Décision du 2026-12-17 :** Semaine et Mois sont une semaine (lundi–dimanche) ou un mois du calendrier, choisis
  dans des listes en cascade sous les onglets (la période courante par défaut) : Semaine → semaine + mois
  + année (seulement les semaines du mois choisi, une semaine à cheval sur deux mois apparaît dans les deux) ;
  Mois → mois + année ; Année → année. Un seul graphique : dépenses, ventes et bénéfice en colonnes
  côte à côte (bénéfice sous zéro quand il est négatif). Couleurs : achats / dépenses en rouge, ventes en rose, vert réservé au bénéfice ; dans le tableau,
  0 € reste blanc. Barre des dépenses : Vendu rose (#ff3db8, comme les ventes), Ouvert bleu (#3b93ee), Restant dans l'or de l'app (#d4af37).
- **Niveaux** (**décision du 2026-12-22**) : 13 niveaux selon le bénéfice total depuis le début, tous flux confondus
  (`src/lib/ranks.ts` : 10 € Magicarpe … 5 000 € Arceus). Encadré dans le profil (logo, carte de la couleur du niveau
  actuel, barre dorée, bénéfice / seuil suivant) ; il ouvre /profil/niveaux : planche des 13, « Acquis » ou barre, retour à la page
  d'origine. Paliers revus : 1 000 Lugia, 1 500 Rayquaza, 2 000 Dialga, 3 000 Giratina, 4 000 Palkia (nouveau).
- **Profil** : pseudo, infos du compte, export Excel (uniquement les opérations dont la source a
  `est_plateforme = true`), déconnexion.

## 9. Groupes et leaderboard (phase secondaire)

Créer un groupe, générer un code d'invitation, rejoindre avec un code, quitter, voir les membres.
Leaderboard classé par bénéfice par défaut, statistique de classement modifiable, stats agrégées.
Données partagées : bénéfice, ROI, nombre de ventes, investissement (masquable par chaque utilisateur).
Opérations individuelles strictement privées ; agrégats via fonction SQL sécurisée uniquement.

## 10. Sécurité Supabase

RLS sur toutes les tables : opérations privées à leur propriétaire ; profil modifiable uniquement par son
propriétaire ; impossible de se donner les droits admin ; groupes visibles par leurs membres ; produits pending
visibles par leur créateur et les admins ; leaderboard via fonctions SQL sécurisées. Clé publishable côté
client, `service_role` uniquement côté serveur et seulement si nécessaire. Ne jamais désactiver la RLS.
En-têtes de sécurité sur toutes les pages (Content-Security-Policy, pas d'affichage dans un autre site). Une donnée
personnelle n'est jamais gardée en cache sur le serveur, seulement dans le navigateur de son propriétaire.

## 11. Architecture

app/, components/ (+ components/ui/ shadcn), lib/ (+ lib/supabase/ clients browser et server), repositories/,
services/, actions/, types/, schemas/, supabase/ (migrations, fonctions, seed). Adaptable en gardant la
séparation des responsabilités.

## 12. Déploiement

Compatible Vercel : variables d'environnement, configuration Supabase, build sans erreur, gestion des
migrations, instructions GitHub ↔ Vercel ↔ Supabase, `.env.example` sans clé réelle.

## 13. Ordre de développement

1. **Initialisation** : vérification, dépendances, config Next/Tailwind/shadcn, structure, première interface
   responsive.
2. **Supabase** : migrations, enums, tables, relations, contraintes, triggers, RLS, création auto du profil.
3. **Authentification** : inscription, connexion, déconnexion, sessions, protection des pages.
4. **Fonctionnalités principales** : achats, ventes, liens vente/achat, FIFO, stock, historique,
   modification/suppression.
5. **Dashboard** : statistiques, bénéfice, ROI, séparation Scalp/Collection/Total, graphiques.
6. **Secondaire** : export Excel, profil, produits en attente, administration.
7. **Groupes** : création/gestion, invitations, leaderboard sécurisé.
8. **Finalisation** : tests, règles métier, responsive, optimisation, préparation Vercel.

## 14. Consignes

Vraie application utilisable. Vérifier que le code compile avant de passer à la suite. S'arrêter et expliquer
précisément quoi faire dès qu'une action externe est nécessaire (Supabase, clés, Vercel). Ne jamais supposer
qu'une configuration externe est déjà faite.
