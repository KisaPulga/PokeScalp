# PokeScalp

Application de gestion de stock et d'opérations Pokémon (scalp et collection).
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

## Types de la base

`src/types/database.types.ts` décrit le schéma pour TypeScript. Après chaque changement de la base :

```bash
pnpm exec supabase login   # une seule fois
pnpm update-types
```

## Widget iPhone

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
      main/ stock/ historique/ dashboard/ profil/ operations/nouvelle/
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

Ajouter un composant shadcn : `pnpm dlx shadcn@latest add <composant>`.
