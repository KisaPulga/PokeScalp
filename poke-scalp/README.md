# PokeScalp

Application de gestion de stock et d'opérations Pokémon (scalp et collection), avec une catégorie facultative « Random » pour les autres objets.
Next.js 16 (App Router) + Supabase. Gestionnaire de paquets : **pnpm**.

## Démarrer

```bash
pnpm install
pnpm dev
```

Puis ouvrir http://localhost:3000.

## Configuration Supabase

1. Copier `.env.example` en `.env.local` (dans `poke-scalp/`) et renseigner l'URL du projet et la clé
   *publishable* (Supabase > Project Settings > API). Ne jamais utiliser la clé `service_role`.
2. Base de données : tout le schéma est dans **`supabase/schema.sql`** (tables, règles métier, RLS,
   données de référence). Sur un nouveau projet Supabase, l'exécuter une fois dans SQL Editor.
   Quand le schéma évolue, ce fichier est mis à jour ET un petit script de modification est fourni
   pour la base existante. Pour donner les droits administrateur :
   `update profil set is_admin = true where id_user = (select id from auth.users where email = '...');`
3. Supabase > Authentication > URL Configuration :
   - **Site URL** = l'adresse du site (`http://localhost:3000` en local) ;
   - **Redirect URLs** : ajouter `http://localhost:3000/**` (et l'adresse de prod + `/**`).
4. (Optionnel, nécessite un SMTP perso) Authentication > Emails > **Confirm signup** : remplacer le lien par
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/main`
   pour que la confirmation marche depuis n'importe quel appareil.

Les clés facultatives (prix du marché, scan par IA) sont décrites dans `.env.example`. Sans elles, l'app fonctionne, mais sans
ces deux fonctions.

## Nouvelle version

À chaque fusion dans `main`, ajouter une ligne en haut de `src/lib/nouveautes.ts` : c'est la page « Nouveautés » de l'app.

## Types de la base

`src/types/database.types.ts` décrit le schéma pour TypeScript. Après chaque changement de la base :

```bash
pnpm exec supabase login   # une seule fois
pnpm update-types
```

## Widget iPhone

Chaque niveau a ses images dans `public/ranks` : `<clé>.svg` (app), `<clé>.png` (petit widget) et `<clé>-blanc.png` (écran
verrouillé, où iOS efface les couleurs), plus `<clé>-aura.webp` pour le duel (480 px, le Pokémon au centre à la moitié de la
taille). Un nouveau niveau a besoin des quatre.

`public/widget-iphone.js` est un script pour l'app Scriptable ; l'installation est expliquée en bas du profil (`/profil`) et dans le guide (`/guide`), partie « Widget iPhone ».
Il lit `GET /api/widget` avec un jeton personnel en lecture seule (section 13 de `supabase/schema.sql`), qui ne donne
accès qu'aux totaux de l'année : bénéfice, et non vendu par flux. Ses règles de calcul (fonction SQL `widget_stats`)
doivent rester les mêmes que celles du dashboard (`src/lib/stats.ts`).

## Architecture

Le cahier des charges complet est dans [docs/cahier-des-charges.md](docs/cahier-des-charges.md).
L'alias `@/` pointe sur `src/`.

```
src/
  proxy.ts                 rafraîchit la session et protège les pages privées
  app/
    page.tsx               accueil public
    (auth)/                connexion / inscription
    auth/confirm/          lien de confirmation d'email
    (app)/                 application connectée (sidebar, menu mobile, bouton +)
      main/ stock/ blocs/ historique/ dashboard/ amis/ profil/ guide/ nouveautes/ admin/ operations/
    api/cotes/             relevé des prix et notifications, chaque matin (horaires dans vercel.json)
    api/widget/            totaux du widget iPhone
  components/
    ui/                    composants shadcn (ne pas modifier à la main sauf besoin)
    layout/                sidebar, header mobile, navigation, en-têtes de page
  lib/                     utilitaires, navigation, clients Supabase (lib/supabase)
  schemas/                 schémas zod
  server/                  code serveur uniquement
    actions/               server actions : vérifient la connexion + valident
    services/              logique métier, erreurs métier (BusinessError)
    repositories/          accès à Supabase uniquement
  types/                   types TypeScript (dont database.types.ts)
supabase/schema.sql        schéma complet de la base (seule référence SQL)
```

### Rapidité

- **Région** : `vercel.json` fait tourner le serveur à Londres (`lhr1`), comme la base Supabase (`eu-west-2`) : une page
  fait plusieurs lectures en base pour un seul aller-retour avec le téléphone. Si la base change de région, changer aussi
  cette ligne.
- **Longues listes** : le stock et l'onglet Set dessinent d'abord de quoi remplir l'écran, puis le reste sans bloquer
  (`useDeferredValue`). Leurs tuiles sont en `memo` : leur passer des fonctions qui ne changent pas.
- **Graphiques** : `recharts` est lourd, toujours chargé à part (`next/dynamic`).
- **Lectures des pages** : `src/server/lectures.ts`. Le résultat reste dans la mémoire du navigateur (5 minutes au plus),
  jamais sur le serveur : les pages du menu sont prêtes avant le clic. Les actions, elles, lisent toujours la base.
- **Après une écriture**, une action appelle toujours `rafraichir()` (`src/server/rafraichir.ts`), sinon l'utilisateur
  verrait d'anciennes données.
- **Mémoire du serveur** (`src/server/memoire.ts`) : seulement les références communes à tous (types, séries, produits
  validés), jamais une donnée personnelle ni un produit en attente.
- Le dashboard calcule tout dans le navigateur (`src/lib/dashboard.ts`).

### Sécurité

Les en-têtes de sécurité (dont la Content-Security-Policy) sont dans `next.config.ts`. Pour afficher des images d'un
nouveau site, l'ajouter à `img-src` **et** à `images.remotePatterns`.

Ajouter un composant shadcn : `pnpm dlx shadcn@latest add <composant>`.
