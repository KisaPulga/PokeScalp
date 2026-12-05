-- =====================================================================
-- PokeScalp — schéma complet de la base (version actuelle)
--
-- Ce fichier décrit la base telle qu'elle doit être : tables, règles métier,
-- droits, RLS et données de référence. C'est la seule référence SQL du projet.
--
-- Usage : à exécuter EN UNE FOIS dans Supabase > SQL Editor, sur une base VIDE
-- (nouveau projet Supabase). Sur une base déjà installée, il échoue dès la
-- première table existante sans rien modifier (tout est dans une transaction).
--
-- Règles métier : voir docs/cahier-des-charges.md (section 7).
-- =====================================================================
begin;

-- =====================================================================
-- 1. Types énumérés
-- =====================================================================
create type public.type_operation as enum ('achat', 'vente');
create type public.flux_operation as enum ('scalp', 'collection');
create type public.statut_produit as enum ('pending', 'approved');
create type public.role_groupe as enum ('createur', 'membre');
-- Label d'une carte gradée (proposé par certaines sociétés, ex. CCC).
create type public.label_gradation as enum ('gold', 'black');

-- =====================================================================
-- 2. Tables
-- =====================================================================
create table public.profil (
  id_user                uuid primary key references auth.users (id) on delete cascade,
  pseudo                 text not null check (pseudo ~ '^[A-Za-z0-9_-]{3,30}$'),
  is_admin               boolean not null default false,
  -- Masque l'investissement dans le leaderboard des groupes.
  masquer_investissement boolean not null default false,
  created_at             timestamptz not null default now()
);
-- Pseudo unique sans tenir compte des majuscules.
create unique index profil_pseudo_unique on public.profil (lower(pseudo));

create table public.type_item (
  id_type_item     uuid primary key default gen_random_uuid(),
  libelle          text not null unique check (char_length(trim(libelle)) between 1 and 50),
  -- true pour "Carte" : le nom précis est obligatoire dans operation.nom_libre.
  nom_libre_requis boolean not null default false,
  -- Précision d'un type principal (ex. ETB, Display, Coffret -> Scellé).
  -- null = type principal (Scellé, Booster, Carte, Autre).
  id_parent        uuid references public.type_item (id_type_item),
  constraint type_item_parent_check check (id_parent is distinct from id_type_item)
);

-- Bloc = génération du JCC (Méga-Évolution, Écarlate & Violet...), regroupe des extensions.
-- Logos : lien https (TCGdex) ou fichier de l'app (public/logos/...).
create table public.bloc (
  id_bloc  uuid primary key default gen_random_uuid(),
  nom      text not null unique check (char_length(trim(nom)) between 1 and 50),
  -- Position d'affichage : 1 = en haut (le plus récent).
  ordre    smallint not null unique check (ordre > 0),
  -- Bloc encore en cours (affiché « 2025 → »).
  en_cours boolean not null default false,
  logo_url text check (logo_url is null or logo_url ~ '^(https://|/logos/)')
);

-- Série = extension (Nuit Noire, Pokémon 151...).
create table public.serie (
  id_serie    uuid primary key default gen_random_uuid(),
  nom         text not null unique check (char_length(trim(nom)) between 1 and 100),
  -- Code officiel (ex. PBL), facultatif.
  code        text check (code is null or char_length(trim(code)) between 1 and 10),
  id_bloc     uuid references public.bloc (id_bloc),
  date_sortie date,
  nb_cartes   integer check (nb_cartes is null or nb_cartes > 0),
  logo_url    text check (logo_url is null or logo_url ~ '^(https://|/logos/)'),
  symbole_url text check (symbole_url is null or symbole_url ~ '^(https://|/logos/)')
);

create table public.source (
  id_source      uuid primary key default gen_random_uuid(),
  libelle        text not null unique check (char_length(trim(libelle)) between 1 and 50),
  est_plateforme boolean not null default false
);

-- Sociétés de gradation des cartes (PSA, CCC...). Une carte sans gradation est "loose".
create table public.gradation (
  id_gradation uuid primary key default gen_random_uuid(),
  libelle      text not null unique check (char_length(trim(libelle)) between 1 and 50),
  -- true si la société propose un Gold Label / Black Label (ex. CCC).
  avec_label   boolean not null default false
);

create table public.produit (
  id_produit   uuid primary key default gen_random_uuid(),
  nom          text not null check (char_length(trim(nom)) between 1 and 120),
  statut       public.statut_produit not null default 'pending',
  id_type_item uuid not null references public.type_item (id_type_item),
  id_serie     uuid references public.serie (id_serie),
  created_by   uuid default auth.uid() references public.profil (id_user) on delete set null,
  created_at   timestamptz not null default now()
);
-- Pas deux produits approuvés identiques (même nom, type et série).
create unique index produit_approuve_unique
  on public.produit (lower(nom), id_type_item, id_serie) nulls not distinct
  where statut = 'approved';

create table public.operation (
  id_operation   uuid primary key default gen_random_uuid(),
  type_operation public.type_operation not null,
  flux           public.flux_operation not null,
  quantite       integer not null check (quantite > 0),
  prix_unitaire  numeric(10, 2) not null check (prix_unitaire >= 0),
  date_operation date not null default current_date,
  id_user        uuid not null default auth.uid() references public.profil (id_user) on delete cascade,
  id_produit     uuid not null references public.produit (id_produit),
  id_source      uuid not null references public.source (id_source),
  nom_libre      text check (nom_libre is null or char_length(nom_libre) between 1 and 120),
  -- Cartes uniquement : société de gradation (null = carte loose, non gradée).
  id_gradation   uuid references public.gradation (id_gradation),
  -- Note sur 10 de la carte gradée : 1, 1.5, 2 ... 10.
  note_gradation numeric(3, 1) check (
    note_gradation is null or (note_gradation between 1 and 10 and note_gradation * 2 = trunc(note_gradation * 2))
  ),
  -- Gold / Black Label (null = aucun).
  label_gradation public.label_gradation,
  -- Série de l'article (par défaut celle du produit ; choisie à la main pour une carte).
  id_serie       uuid references public.serie (id_serie),
  -- Départage les achats du même jour pour le FIFO.
  created_at     timestamptz not null default now(),
  -- Une carte loose n'a ni note ni label.
  constraint operation_gradation_check
    check (id_gradation is not null or (note_gradation is null and label_gradation is null))
);

-- Lien vente -> achat(s). Supprimer une vente supprime ses liens (cascade).
-- Un achat lié ne peut pas être supprimé : la clé est vérifiée en fin de transaction
-- (deferred), ce qui permet quand même de supprimer un compte entier en cascade.
create table public.lier (
  id_operation_vente uuid not null references public.operation (id_operation) on delete cascade,
  id_operation_achat uuid not null references public.operation (id_operation)
                     deferrable initially deferred,
  quantite           integer not null check (quantite > 0),
  primary key (id_operation_vente, id_operation_achat)
);

create table public.groupe (
  id_groupe       uuid primary key default gen_random_uuid(),
  nom             text not null check (char_length(trim(nom)) between 1 and 50),
  date_creation   date not null default current_date,
  code_invitation text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
);

create table public.appartenir (
  id_user       uuid not null references public.profil (id_user) on delete cascade,
  id_groupe     uuid not null references public.groupe (id_groupe) on delete cascade,
  role          public.role_groupe not null default 'membre',
  date_adhesion timestamptz not null default now(),
  primary key (id_user, id_groupe)
);

-- Index sur les clés étrangères et les filtres fréquents.
create index operation_user_flux_idx  on public.operation (id_user, flux, type_operation, date_operation);
create index operation_produit_idx    on public.operation (id_produit);
create index operation_source_idx     on public.operation (id_source);
create index operation_gradation_idx  on public.operation (id_gradation);
create index operation_serie_idx      on public.operation (id_serie);
create index lier_achat_idx           on public.lier (id_operation_achat);
create index produit_type_item_idx    on public.produit (id_type_item);
create index produit_serie_idx        on public.produit (id_serie);
create index serie_bloc_idx           on public.serie (id_bloc);
create index produit_created_by_idx   on public.produit (created_by);
create index appartenir_groupe_idx    on public.appartenir (id_groupe);

-- =====================================================================
-- 3. Fonctions utilisées par les règles d'accès (RLS)
--    security definer : elles lisent les tables sans repasser par la RLS
--    (évite les boucles), mais ne renvoient qu'un booléen.
-- =====================================================================
create function public.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce((select is_admin from public.profil where id_user = (select auth.uid())), false);
$$;

create function public.est_membre(p_id_groupe uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.appartenir
    where id_groupe = p_id_groupe and id_user = (select auth.uid())
  );
$$;

-- true si l'utilisateur connecté partage au moins un groupe avec p_id_user.
create function public.partage_groupe(p_id_user uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.appartenir moi
    join public.appartenir autre on autre.id_groupe = moi.id_groupe
    where moi.id_user = (select auth.uid()) and autre.id_user = p_id_user
  );
$$;

-- Appelée avant l'inscription (donc aussi sans être connecté).
create function public.pseudo_disponible(p_pseudo text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select not exists (select 1 from public.profil where lower(pseudo) = lower(trim(p_pseudo)));
$$;

-- =====================================================================
-- 4. Création automatique du profil à l'inscription
-- =====================================================================
create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_pseudo text := trim(coalesce(new.raw_user_meta_data ->> 'pseudo', ''));
begin
  -- Pseudo invalide (inscription faite hors de l'app) : pseudo générique.
  if v_pseudo !~ '^[A-Za-z0-9_-]{3,30}$' then
    v_pseudo := 'joueur';
  end if;
  -- Pseudo générique ou déjà pris : suffixe unique.
  if v_pseudo = 'joueur' or exists (select 1 from public.profil where lower(pseudo) = lower(v_pseudo)) then
    v_pseudo := left(v_pseudo, 23) || '_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;

  insert into public.profil (id_user, pseudo) values (new.id, v_pseudo);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Profils pour les comptes déjà existants.
insert into public.profil (id_user, pseudo)
select id, 'joueur_' || substr(replace(id::text, '-', ''), 1, 6)
from auth.users;

-- =====================================================================
-- 5. Règles métier sur les opérations
-- =====================================================================

-- Avant insertion / modification d'une opération.
create function public.valider_operation()
returns trigger language plpgsql set search_path = ''
as $$
declare
  v_produit      public.produit%rowtype;
  v_requis       boolean;
  v_lie          boolean;
  v_quantite_lie integer;
  v_date_limite  date;
  -- Activé uniquement par fusionner_produit (administration).
  v_fusion       boolean := coalesce(current_setting('pokescalp.fusion', true), '') = 'on';
begin
  new.nom_libre := nullif(trim(new.nom_libre), '');

  if tg_op = 'UPDATE' then
    if new.type_operation <> old.type_operation then
      raise exception 'Le type d''une opération (achat / vente) ne peut pas être modifié';
    end if;
    if new.id_user <> old.id_user then
      raise exception 'Le propriétaire d''une opération ne peut pas être modifié';
    end if;
  end if;

  -- Produit utilisable : approuvé, ou en attente mais créé par cet utilisateur.
  select * into v_produit from public.produit where id_produit = new.id_produit;
  if not found or (v_produit.statut = 'pending' and v_produit.created_by is distinct from new.id_user) then
    raise exception 'Produit introuvable';
  end if;

  select nom_libre_requis into v_requis from public.type_item where id_type_item = v_produit.id_type_item;
  if v_requis and new.nom_libre is null then
    raise exception 'Le nom de la carte est obligatoire pour ce produit';
  end if;
  if not v_requis and new.id_gradation is not null then
    raise exception 'La gradation ne concerne que les cartes';
  end if;
  if new.label_gradation is not null and not exists (
    select 1 from public.gradation where id_gradation = new.id_gradation and avec_label
  ) then
    raise exception 'Cette société de gradation ne propose pas de Gold / Black Label';
  end if;
  -- Sans série choisie, l'opération prend celle du produit.
  if new.id_serie is null then
    new.id_serie := v_produit.id_serie;
  end if;

  if tg_op = 'UPDATE' and not v_fusion then
    if new.type_operation = 'achat' then
      select coalesce(sum(l.quantite), 0), min(v.date_operation)
        into v_quantite_lie, v_date_limite
      from public.lier l
      join public.operation v on v.id_operation = l.id_operation_vente
      where l.id_operation_achat = new.id_operation;

      if v_quantite_lie > 0 then
        if new.quantite < v_quantite_lie then
          raise exception 'Quantité trop faible : % article(s) de cet achat sont déjà vendus', v_quantite_lie;
        end if;
        if new.flux <> old.flux or new.id_produit <> old.id_produit
           or (v_requis and new.nom_libre is distinct from old.nom_libre)
           or new.id_gradation is distinct from old.id_gradation
           or new.note_gradation is distinct from old.note_gradation
           or new.label_gradation is distinct from old.label_gradation
           or new.id_serie is distinct from old.id_serie then
          raise exception 'Cet achat est lié à des ventes : son flux, son produit, son nom, sa gradation et sa série ne peuvent plus être modifiés';
        end if;
        if new.date_operation > v_date_limite then
          raise exception 'Cet achat ne peut pas être daté après ses ventes (%)', v_date_limite;
        end if;
      end if;
    else
      select count(*) > 0, max(a.date_operation)
        into v_lie, v_date_limite
      from public.lier l
      join public.operation a on a.id_operation = l.id_operation_achat
      where l.id_operation_vente = new.id_operation;

      if v_lie then
        if new.flux <> old.flux or new.id_produit <> old.id_produit
           or (v_requis and new.nom_libre is distinct from old.nom_libre)
           or new.id_gradation is distinct from old.id_gradation
           or new.note_gradation is distinct from old.note_gradation
           or new.label_gradation is distinct from old.label_gradation
           or new.id_serie is distinct from old.id_serie then
          raise exception 'Modifie le flux, le produit, le nom, la gradation ou la série d''une vente avec la fonction modifier_vente';
        end if;
        if new.date_operation < v_date_limite then
          raise exception 'La vente ne peut pas être antérieure à ses achats (%)', v_date_limite;
        end if;
      end if;
    end if;
  end if;

  return new;
end;
$$;

create trigger operation_valider
  before insert or update on public.operation
  for each row execute function public.valider_operation();

-- Avant insertion / modification d'un lien vente -> achat.
create function public.valider_lien()
returns trigger language plpgsql set search_path = ''
as $$
declare
  v_achat   public.operation%rowtype;
  v_vente   public.operation%rowtype;
  v_requis  boolean;
  v_deja    integer;
begin
  -- Verrou sur l'achat : deux ventes simultanées sur le même achat sont traitées l'une après l'autre.
  select * into v_achat from public.operation where id_operation = new.id_operation_achat for update;
  select * into v_vente from public.operation where id_operation = new.id_operation_vente;

  if v_achat.id_operation is null or v_achat.type_operation <> 'achat' then
    raise exception 'Achat introuvable';
  end if;
  if v_vente.id_operation is null or v_vente.type_operation <> 'vente' then
    raise exception 'Vente introuvable';
  end if;
  if v_achat.id_user <> v_vente.id_user then
    raise exception 'L''achat et la vente doivent appartenir au même utilisateur';
  end if;
  if v_achat.flux <> v_vente.flux then
    raise exception 'Une vente % ne peut pas être liée à un achat %', v_vente.flux, v_achat.flux;
  end if;
  if v_achat.id_produit <> v_vente.id_produit then
    raise exception 'L''achat et la vente doivent concerner le même produit';
  end if;

  select t.nom_libre_requis into v_requis
  from public.produit p
  join public.type_item t on t.id_type_item = p.id_type_item
  where p.id_produit = v_achat.id_produit;
  if v_requis and lower(v_achat.nom_libre) is distinct from lower(v_vente.nom_libre) then
    raise exception 'L''achat et la vente doivent concerner la même carte';
  end if;
  if v_achat.id_gradation is distinct from v_vente.id_gradation
     or v_achat.note_gradation is distinct from v_vente.note_gradation
     or v_achat.label_gradation is distinct from v_vente.label_gradation then
    raise exception 'L''achat et la vente doivent avoir la même gradation, note et label (ou être tous deux loose)';
  end if;
  if v_achat.id_serie is distinct from v_vente.id_serie then
    raise exception 'L''achat et la vente doivent concerner la même série';
  end if;

  if v_vente.date_operation < v_achat.date_operation then
    raise exception 'La vente ne peut pas être antérieure à l''achat du %', v_achat.date_operation;
  end if;

  -- Quantité déjà liée à cet achat (hors ligne en cours de modification).
  select coalesce(sum(quantite), 0) into v_deja
  from public.lier
  where id_operation_achat = new.id_operation_achat
    and (tg_op = 'INSERT'
         or (id_operation_vente, id_operation_achat) <> (old.id_operation_vente, old.id_operation_achat));

  if v_deja + new.quantite > v_achat.quantite then
    raise exception 'Stock insuffisant sur l''achat du % : % article(s) disponible(s)',
      v_achat.date_operation, v_achat.quantite - v_deja;
  end if;

  return new;
end;
$$;

create trigger lier_valider
  before insert or update on public.lier
  for each row execute function public.valider_lien();

-- Vérifié à la fin de la transaction : une vente ne peut pas être liée à plus
-- d'articles qu'elle n'en compte. Elle peut être liée partiellement ou pas du tout
-- (la partie non liée n'a pas de coût connu : hors stock, hors bénéfice et ROI).
create function public.verifier_quantite_vente()
returns trigger language plpgsql set search_path = ''
as $$
declare
  v_ids      uuid[];
  v_id       uuid;
  v_quantite integer;
  v_lie      integer;
begin
  if tg_table_name = 'lier' then
    v_ids := array[new.id_operation_vente, old.id_operation_vente];
  else
    v_ids := array[new.id_operation];
  end if;

  foreach v_id in array v_ids loop
    continue when v_id is null;
    select quantite into v_quantite
    from public.operation
    where id_operation = v_id and type_operation = 'vente';
    continue when not found; -- vente supprimée entre-temps

    select coalesce(sum(quantite), 0) into v_lie from public.lier where id_operation_vente = v_id;
    if v_lie > v_quantite then
      raise exception 'Trop d''articles liés : la vente porte sur % article(s), % sont liés à des achats', v_quantite, v_lie;
    end if;
  end loop;

  return null;
end;
$$;

create constraint trigger lier_quantite_vente
  after insert or update or delete on public.lier
  deferrable initially deferred
  for each row execute function public.verifier_quantite_vente();

create constraint trigger operation_quantite_vente
  after insert or update on public.operation
  deferrable initially deferred
  for each row when (new.type_operation = 'vente')
  execute function public.verifier_quantite_vente();

-- =====================================================================
-- 6. Vue du stock : chaque achat avec sa quantité vendue et restante
--    security_invoker : la RLS de l'utilisateur s'applique (il ne voit que ses achats).
-- =====================================================================
create view public.stock_achat with (security_invoker = true) as
select
  o.id_operation,
  o.id_user,
  o.flux,
  o.id_produit,
  o.id_source,
  o.nom_libre,
  o.date_operation,
  o.created_at,
  o.quantite,
  o.prix_unitaire,
  coalesce(sum(l.quantite), 0)::integer              as quantite_vendue,
  (o.quantite - coalesce(sum(l.quantite), 0))::integer as quantite_restante
from public.operation o
left join public.lier l on l.id_operation_achat = o.id_operation
where o.type_operation = 'achat'
group by o.id_operation;

-- Vue détaillée des opérations : une ligne par opération, avec le produit, le type,
-- la série et la source, plus les quantités et le coût liés.
--   type_libelle : type principal (Scellé, Booster, Carte, Autre)
--   sous_type_libelle : précision éventuelle (ex. ETB pour un scellé)
--   gradation_libelle : société de gradation d'une carte (null = loose)
--   note_gradation / label_gradation : note sur 10 et Gold / Black Label
--   achat : quantite_vendue / quantite_restante (articles encore en stock)
--   vente : quantite_liee (articles rattachés à des achats) et cout_lie
--           (coût d'acquisition réel de ces articles, sans prix moyen)
-- security_invoker : la RLS de l'utilisateur s'applique (il ne voit que ses opérations).
create view public.operation_detail with (security_invoker = true) as
select
  o.id_operation,
  o.id_user,
  o.type_operation,
  o.flux,
  o.quantite,
  o.prix_unitaire,
  (o.quantite * o.prix_unitaire)::numeric(12, 2)                       as prix_total,
  o.date_operation,
  o.created_at,
  o.nom_libre,
  o.id_produit,
  p.nom                                                                as produit_nom,
  p.statut                                                             as produit_statut,
  p.id_type_item,
  coalesce(tp.libelle, t.libelle)                                      as type_libelle,
  t.nom_libre_requis,
  o.id_serie,
  s.nom                                                                as serie_libelle,
  o.id_source,
  src.libelle                                                          as source_libelle,
  src.est_plateforme,
  case when o.type_operation = 'achat' then coalesce(va.quantite, 0) end::integer              as quantite_vendue,
  case when o.type_operation = 'achat' then o.quantite - coalesce(va.quantite, 0) end::integer as quantite_restante,
  case when o.type_operation = 'vente' then coalesce(lv.quantite, 0) end::integer              as quantite_liee,
  case when o.type_operation = 'vente' then coalesce(lv.cout, 0) end::numeric(12, 2)           as cout_lie,
  case when t.id_parent is not null then t.libelle end                 as sous_type_libelle,
  o.id_gradation,
  g.libelle                                                            as gradation_libelle,
  o.note_gradation,
  o.label_gradation
from public.operation o
join public.produit p        on p.id_produit = o.id_produit
join public.type_item t      on t.id_type_item = p.id_type_item
left join public.type_item tp on tp.id_type_item = t.id_parent
left join public.serie s     on s.id_serie = o.id_serie
join public.source src       on src.id_source = o.id_source
left join public.gradation g on g.id_gradation = o.id_gradation
left join lateral (
  select sum(l.quantite) as quantite
  from public.lier l
  where l.id_operation_achat = o.id_operation
) va on true
left join lateral (
  select sum(l.quantite) as quantite, sum(l.quantite * a.prix_unitaire) as cout
  from public.lier l
  join public.operation a on a.id_operation = l.id_operation_achat
  where l.id_operation_vente = o.id_operation
) lv on true;

-- =====================================================================
-- 7. Enregistrer / modifier une vente avec ses liens, en une seule transaction
--    p_liens : [{"id_operation_achat": "<uuid>", "quantite": 2}, ...] (vide ou null = vente sans achat)
--    (security invoker : la RLS de l'utilisateur s'applique)
-- =====================================================================
create function public.enregistrer_vente(
  p_flux           public.flux_operation,
  p_id_produit     uuid,
  p_id_source      uuid,
  p_quantite       integer,
  p_prix_unitaire  numeric,
  p_date_operation date,
  p_nom_libre      text,
  p_id_gradation   uuid,
  p_note_gradation numeric,
  p_label_gradation public.label_gradation,
  p_id_serie       uuid,
  p_liens          jsonb
)
returns uuid language plpgsql set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.operation
    (type_operation, flux, id_produit, id_source, quantite, prix_unitaire, date_operation, nom_libre, id_gradation,
     note_gradation, label_gradation, id_serie)
  values
    ('vente', p_flux, p_id_produit, p_id_source, p_quantite, p_prix_unitaire, p_date_operation, p_nom_libre, p_id_gradation,
     p_note_gradation, p_label_gradation, p_id_serie)
  returning id_operation into v_id;

  insert into public.lier (id_operation_vente, id_operation_achat, quantite)
  select v_id, (e ->> 'id_operation_achat')::uuid, (e ->> 'quantite')::integer
  from jsonb_array_elements(coalesce(p_liens, '[]'::jsonb)) as e;

  return v_id;
end;
$$;

create function public.modifier_vente(
  p_id_operation   uuid,
  p_flux           public.flux_operation,
  p_id_produit     uuid,
  p_id_source      uuid,
  p_quantite       integer,
  p_prix_unitaire  numeric,
  p_date_operation date,
  p_nom_libre      text,
  p_id_gradation   uuid,
  p_note_gradation numeric,
  p_label_gradation public.label_gradation,
  p_id_serie       uuid,
  p_liens          jsonb
)
returns void language plpgsql set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.operation where id_operation = p_id_operation and type_operation = 'vente'
  ) then
    raise exception 'Vente introuvable';
  end if;

  -- On repart de zéro : anciens liens supprimés, vente mise à jour, nouveaux liens créés.
  delete from public.lier where id_operation_vente = p_id_operation;

  update public.operation set
    flux = p_flux,
    id_produit = p_id_produit,
    id_source = p_id_source,
    quantite = p_quantite,
    prix_unitaire = p_prix_unitaire,
    date_operation = p_date_operation,
    nom_libre = p_nom_libre,
    id_gradation = p_id_gradation,
    note_gradation = p_note_gradation,
    label_gradation = p_label_gradation,
    id_serie = p_id_serie
  where id_operation = p_id_operation;

  insert into public.lier (id_operation_vente, id_operation_achat, quantite)
  select p_id_operation, (e ->> 'id_operation_achat')::uuid, (e ->> 'quantite')::integer
  from jsonb_array_elements(coalesce(p_liens, '[]'::jsonb)) as e;
end;
$$;

-- =====================================================================
-- 8. Administration : fusionner un produit (en attente) dans un produit approuvé
-- =====================================================================
create function public.fusionner_produit(p_id_source uuid, p_id_cible uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Réservé aux administrateurs' using errcode = '42501';
  end if;
  if p_id_source = p_id_cible then
    raise exception 'Choisis deux produits différents';
  end if;
  if not exists (select 1 from public.produit where id_produit = p_id_cible and statut = 'approved') then
    raise exception 'Le produit cible doit être approuvé';
  end if;

  perform set_config('pokescalp.fusion', 'on', true);
  update public.operation set id_produit = p_id_cible where id_produit = p_id_source;
  perform set_config('pokescalp.fusion', 'off', true);

  delete from public.produit where id_produit = p_id_source;
end;
$$;

-- =====================================================================
-- 9. Groupes : création, adhésion par code, départ
--     security definer : un non-membre ne peut pas lire le groupe, il faut donc
--     passer par ces fonctions, qui vérifient elles-mêmes l'utilisateur.
-- =====================================================================
create function public.creer_groupe(p_nom text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Connexion requise' using errcode = '42501';
  end if;
  insert into public.groupe (nom) values (trim(p_nom)) returning id_groupe into v_id;
  insert into public.appartenir (id_user, id_groupe, role) values (auth.uid(), v_id, 'createur');
  return v_id;
end;
$$;

create function public.rejoindre_groupe(p_code text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Connexion requise' using errcode = '42501';
  end if;
  select id_groupe into v_id from public.groupe where code_invitation = upper(trim(p_code));
  if v_id is null then
    raise exception 'Code d''invitation invalide';
  end if;
  insert into public.appartenir (id_user, id_groupe) values (auth.uid(), v_id)
  on conflict do nothing;
  return v_id;
end;
$$;

create function public.quitter_groupe(p_id_groupe uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_role public.role_groupe;
begin
  delete from public.appartenir
  where id_groupe = p_id_groupe and id_user = auth.uid()
  returning role into v_role;

  if v_role is null then
    raise exception 'Tu ne fais pas partie de ce groupe';
  end if;

  if v_role = 'createur' then
    -- Le membre le plus ancien devient créateur ; s'il n'y en a plus, le groupe est supprimé.
    update public.appartenir set role = 'createur'
    where (id_user, id_groupe) = (
      select id_user, id_groupe from public.appartenir
      where id_groupe = p_id_groupe
      order by date_adhesion
      limit 1
    );
    if not found then
      delete from public.groupe where id_groupe = p_id_groupe;
    end if;
  end if;
end;
$$;

-- =====================================================================
-- 10. Droits
-- =====================================================================
-- Rien pour les visiteurs non connectés, sauf la vérification du pseudo.
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from public, anon;
grant execute on function public.pseudo_disponible(text) to anon, authenticated;

-- Fonctions appelables par un utilisateur connecté.
grant execute on function
  public.is_admin(),
  public.est_membre(uuid),
  public.partage_groupe(uuid),
  public.enregistrer_vente(public.flux_operation, uuid, uuid, integer, numeric, date, text, uuid, numeric, public.label_gradation, uuid, jsonb),
  public.modifier_vente(uuid, public.flux_operation, uuid, uuid, integer, numeric, date, text, uuid, numeric, public.label_gradation, uuid, jsonb),
  public.fusionner_produit(uuid, uuid),
  public.creer_groupe(text),
  public.rejoindre_groupe(text),
  public.quitter_groupe(uuid)
to authenticated;

-- Fonctions de triggers : jamais appelées directement.
revoke execute on function
  public.handle_new_user(),
  public.valider_operation(),
  public.valider_lien(),
  public.verifier_quantite_vente()
from authenticated;

-- Profil : un utilisateur ne peut modifier que son pseudo et sa confidentialité
-- (jamais is_admin). Création par trigger, suppression par cascade.
revoke insert, update, delete on public.profil from authenticated;
grant update (pseudo, masquer_investissement) on public.profil to authenticated;

-- Groupes : écriture uniquement via les fonctions de la section 10.
revoke insert, update, delete on public.groupe, public.appartenir from authenticated;

grant select on public.stock_achat, public.operation_detail to authenticated;

-- =====================================================================
-- 11. Règles d'accès (RLS) — activées sur toutes les tables
-- =====================================================================
alter table public.profil     enable row level security;
alter table public.type_item  enable row level security;
alter table public.bloc       enable row level security;
alter table public.serie      enable row level security;
alter table public.source     enable row level security;
alter table public.gradation  enable row level security;
alter table public.produit    enable row level security;
alter table public.operation  enable row level security;
alter table public.lier       enable row level security;
alter table public.groupe     enable row level security;
alter table public.appartenir enable row level security;

-- Profil : soi-même, les membres de ses groupes, et les admins.
create policy profil_select on public.profil for select to authenticated
  using (id_user = (select auth.uid()) or (select public.is_admin()) or public.partage_groupe(id_user));
create policy profil_update on public.profil for update to authenticated
  using (id_user = (select auth.uid())) with check (id_user = (select auth.uid()));

-- Référentiels (type d'article, bloc, série, source, gradation) : lecture pour tous, écriture admin.
create policy type_item_select on public.type_item for select to authenticated using (true);
create policy type_item_admin on public.type_item for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy bloc_select on public.bloc for select to authenticated using (true);
create policy bloc_admin on public.bloc for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy serie_select on public.serie for select to authenticated using (true);
create policy serie_admin on public.serie for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy source_select on public.source for select to authenticated using (true);
create policy source_admin on public.source for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy gradation_select on public.gradation for select to authenticated using (true);
create policy gradation_admin on public.gradation for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Produits : approuvés visibles par tous ; en attente visibles par leur créateur et les admins.
create policy produit_select on public.produit for select to authenticated
  using (statut = 'approved' or created_by = (select auth.uid()) or (select public.is_admin()));
create policy produit_insert on public.produit for insert to authenticated
  with check (
    (statut = 'pending' and created_by = (select auth.uid()))
    or (select public.is_admin())
  );
create policy produit_update on public.produit for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy produit_delete on public.produit for delete to authenticated
  using ((select public.is_admin()));

-- Opérations : strictement privées.
create policy operation_select on public.operation for select to authenticated
  using (id_user = (select auth.uid()));
create policy operation_insert on public.operation for insert to authenticated
  with check (id_user = (select auth.uid()));
create policy operation_update on public.operation for update to authenticated
  using (id_user = (select auth.uid())) with check (id_user = (select auth.uid()));
create policy operation_delete on public.operation for delete to authenticated
  using (id_user = (select auth.uid()));

-- Liens : ceux de ses propres ventes.
create policy lier_all on public.lier for all to authenticated
  using (exists (
    select 1 from public.operation o
    where o.id_operation = id_operation_vente and o.id_user = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.operation o
    where o.id_operation = id_operation_vente and o.id_user = (select auth.uid())
  ));

-- Groupes : visibles par leurs membres uniquement.
create policy groupe_select on public.groupe for select to authenticated
  using (public.est_membre(id_groupe));
create policy appartenir_select on public.appartenir for select to authenticated
  using (public.est_membre(id_groupe));

-- =====================================================================
-- 12. Données de référence
-- =====================================================================
-- Types principaux.
insert into public.type_item (libelle, nom_libre_requis) values
  ('Scellé', false),
  ('Booster', false),
  ('Carte', true),
  ('Autre', false);

-- Précisions possibles pour un scellé.
insert into public.type_item (libelle, nom_libre_requis, id_parent)
select v.libelle, false, p.id_type_item
from (values ('ETB'), ('Display'), ('Coffret')) as v(libelle)
cross join public.type_item p
where p.libelle = 'Scellé';

insert into public.source (libelle, est_plateforme) values
  ('Cardmarket', true),
  ('eBay', true),
  ('Vinted', true),
  ('Leboncoin', true),
  ('Boutique', false),
  ('RMP', false),
  ('Autre', false);

-- Produit générique pour les cartes (le nom précis va dans operation.nom_libre).
insert into public.produit (nom, statut, id_type_item, created_by)
select 'Carte', 'approved', id_type_item, null from public.type_item where libelle = 'Carte';

insert into public.gradation (libelle, avec_label) values ('PSA', false), ('CCC', true), ('PCA', false), ('CollectAura', false);

-- Blocs (ordre : 1 = affiché en haut) et leurs extensions.
-- Logos et symboles : TCGdex (assets.tcgdex.net), base de données ouverte du JCC Pokémon.
insert into public.bloc (nom, ordre, en_cours, logo_url) values
  ('Méga-Évolution', 1, true, 'https://assets.tcgdex.net/fr/me/me01/logo.png'),
  ('Écarlate & Violet', 2, false, 'https://assets.tcgdex.net/fr/sv/sv01/logo.png'),
  ('Épée & Bouclier', 3, false, 'https://assets.tcgdex.net/fr/swsh/swsh1/logo.png'),
  ('Soleil & Lune', 4, false, 'https://assets.tcgdex.net/fr/sm/sm1/logo.png'),
  ('XY', 5, false, 'https://assets.tcgdex.net/fr/xy/xy1/logo.png'),
  ('Noir & Blanc', 6, false, 'https://assets.tcgdex.net/fr/bw/bw1/logo.png'),
  ('L''Appel des Légendes', 7, false, 'https://assets.tcgdex.net/fr/col/col1/logo.png'),
  ('HeartGold SoulSilver', 8, false, 'https://assets.tcgdex.net/fr/hgss/hgss1/logo.png'),
  ('Platine', 9, false, 'https://assets.tcgdex.net/fr/pl/pl1/logo.png'),
  ('Diamant & Perle', 10, false, 'https://assets.tcgdex.net/en/dp/dp1/logo.png'),
  ('EX', 11, false, 'https://assets.tcgdex.net/fr/ex/ex1/logo.png'),
  ('Wizards', 12, false, null),
  ('McDonald''s', 13, true, null);

insert into public.serie (nom, code, id_bloc, date_sortie, nb_cartes, logo_url, symbole_url)
select v.nom, v.code, b.id_bloc, v.date_sortie::date, v.nb_cartes, v.logo_url, v.symbole_url
from (values
  ('Règne Delta', 'DLR', 'Méga-Évolution', '2026-11-06', 141, '/logos/regne-delta.webp', null),
  ('30ᵉ Anniversaire', '30C', 'Méga-Évolution', '2026-09-16', 191, 'https://assets.tcgdex.net/fr/me/30th/logo.png', null),
  ('Nuit Noire', 'PBL', 'Méga-Évolution', '2026-07-17', 120, 'https://assets.tcgdex.net/fr/me/me05/logo.png', null),
  ('Chaos Ascendant', 'CRI', 'Méga-Évolution', '2026-05-22', 122, 'https://assets.tcgdex.net/fr/me/me04/logo.png', 'https://assets.tcgdex.net/univ/me/me04/symbol.png'),
  ('Équilibre Parfait', 'POR', 'Méga-Évolution', '2026-03-27', 124, 'https://assets.tcgdex.net/fr/me/me03/logo.png', 'https://assets.tcgdex.net/univ/me/me03/symbol.png'),
  ('Héros Transcendants', 'ASC', 'Méga-Évolution', '2026-01-30', 295, 'https://assets.tcgdex.net/fr/me/me02.5/logo.png', 'https://assets.tcgdex.net/univ/me/me02.5/symbol.png'),
  ('Flammes Fantasmagoriques', 'PFL', 'Méga-Évolution', '2025-11-14', 130, 'https://assets.tcgdex.net/fr/me/me02/logo.png', 'https://assets.tcgdex.net/univ/me/me02/symbol.png'),
  ('Méga-Évolution', 'MEG', 'Méga-Évolution', '2025-09-26', 188, 'https://assets.tcgdex.net/fr/me/me01/logo.png', 'https://assets.tcgdex.net/univ/me/me01/symbol.png'),
  ('Énergies Méga-Évolution', 'MEE', 'Méga-Évolution', '2025-09-25', 16, null, null),
  ('Promos Méga-Évolution', 'MEP', 'Méga-Évolution', '2025-09-26', 115, null, null),
  ('Flamme Blanche', 'WHT', 'Écarlate & Violet', '2025-07-17', 173, 'https://assets.tcgdex.net/fr/sv/sv10.5w/logo.png', 'https://assets.tcgdex.net/univ/sv/sv10.5w/symbol.png'),
  ('Foudre Noire', 'BLK', 'Écarlate & Violet', '2025-07-17', 172, 'https://assets.tcgdex.net/fr/sv/sv10.5b/logo.png', 'https://assets.tcgdex.net/univ/sv/sv10.5b/symbol.png'),
  ('Rivalités Destinées', 'DRI', 'Écarlate & Violet', '2025-05-30', 244, 'https://assets.tcgdex.net/fr/sv/sv10/logo.png', 'https://assets.tcgdex.net/univ/sv/sv10/symbol.png'),
  ('Aventures Ensemble', 'JTG', 'Écarlate & Violet', '2025-03-28', 190, 'https://assets.tcgdex.net/fr/sv/sv09/logo.png', 'https://assets.tcgdex.net/univ/sv/sv09/symbol.png'),
  ('Évolutions Prismatiques', 'PRE', 'Écarlate & Violet', '2025-01-17', 180, 'https://assets.tcgdex.net/fr/sv/sv08.5/logo.png', null),
  ('Étincelles Déferlantes', 'SSP', 'Écarlate & Violet', '2024-11-08', 252, 'https://assets.tcgdex.net/fr/sv/sv08/logo.png', null),
  ('Couronne Stellaire', 'SCR', 'Écarlate & Violet', '2024-09-13', 175, 'https://assets.tcgdex.net/fr/sv/sv07/logo.png', null),
  ('Fable Nébuleuse', 'SFA', 'Écarlate & Violet', '2024-08-02', 99, 'https://assets.tcgdex.net/fr/sv/sv06.5/logo.png', 'https://assets.tcgdex.net/univ/sv/sv06.5/symbol.png'),
  ('Mascarade Crépusculaire', 'TWM', 'Écarlate & Violet', '2024-05-24', 226, 'https://assets.tcgdex.net/fr/sv/sv06/logo.png', 'https://assets.tcgdex.net/univ/sv/sv06/symbol.png'),
  ('Forces Temporelles', 'TEF', 'Écarlate & Violet', '2024-03-22', 218, 'https://assets.tcgdex.net/fr/sv/sv05/logo.png', 'https://assets.tcgdex.net/univ/sv/sv05/symbol.png'),
  ('Destinées de Paldea', 'PAF', 'Écarlate & Violet', '2024-01-26', 245, 'https://assets.tcgdex.net/fr/sv/sv04.5/logo.png', 'https://assets.tcgdex.net/univ/sv/sv04.5/symbol.png'),
  ('Faille Paradoxe', 'PAR', 'Écarlate & Violet', '2023-11-03', 266, 'https://assets.tcgdex.net/fr/sv/sv04/logo.png', 'https://assets.tcgdex.net/univ/sv/sv04/symbol.png'),
  ('Mon premier combat', null, 'Écarlate & Violet', '2023-09-01', 48, '/logos/my-first-battle.webp', null),
  ('Pokémon 151', 'MEW', 'Écarlate & Violet', '2023-09-22', 208, 'https://assets.tcgdex.net/fr/sv/sv03.5/logo.png', 'https://assets.tcgdex.net/univ/sv/sv03.5/symbol.png'),
  ('Flammes Obsidiennes', 'OBF', 'Écarlate & Violet', '2023-08-11', 230, 'https://assets.tcgdex.net/fr/sv/sv03/logo.png', 'https://assets.tcgdex.net/univ/sv/sv03/symbol.png'),
  ('Évolutions à Paldea', 'PAL', 'Écarlate & Violet', '2023-06-09', 279, 'https://assets.tcgdex.net/fr/sv/sv02/logo.png', 'https://assets.tcgdex.net/univ/sv/sv02/symbol.png'),
  ('Écarlate et Violet', 'SVI', 'Écarlate & Violet', '2023-03-31', 258, 'https://assets.tcgdex.net/fr/sv/sv01/logo.png', 'https://assets.tcgdex.net/univ/sv/sv01/symbol.png'),
  ('Énergies Écarlate et Violet', 'SVE', 'Écarlate & Violet', '2023-03-31', 24, null, null),
  ('Promos Écarlate et Violet', 'SVP', 'Écarlate & Violet', '2023-03-31', 225, null, null),
  ('Zénith Suprême', 'CRZ', 'Épée & Bouclier', '2023-01-20', 230, 'https://assets.tcgdex.net/fr/swsh/swsh12.5/logo.png', 'https://assets.tcgdex.net/univ/swsh/swsh12.5/symbol.png'),
  ('Tempête Argentée', 'SIT', 'Épée & Bouclier', '2022-11-11', 245, 'https://assets.tcgdex.net/fr/swsh/swsh12/logo.png', 'https://assets.tcgdex.net/univ/swsh/swsh12/symbol.png'),
  ('Origine Perdue', 'LOR', 'Épée & Bouclier', '2022-09-09', 248, 'https://assets.tcgdex.net/fr/swsh/swsh11/logo.png', 'https://assets.tcgdex.net/univ/swsh/swsh11/symbol.png'),
  ('Pokémon GO', 'PGO', 'Épée & Bouclier', '2022-07-01', 88, 'https://assets.tcgdex.net/fr/swsh/swsh10.5/logo.png', 'https://assets.tcgdex.net/univ/swsh/swsh10.5/symbol.png'),
  ('Astres Radieux', 'ASR', 'Épée & Bouclier', '2022-05-27', 246, 'https://assets.tcgdex.net/fr/swsh/swsh10/logo.png', 'https://assets.tcgdex.net/univ/swsh/swsh10/symbol.png'),
  ('Stars Étincelantes', 'BRS', 'Épée & Bouclier', '2022-03-01', 216, 'https://assets.tcgdex.net/fr/swsh/swsh9/logo.png', 'https://assets.tcgdex.net/univ/swsh/swsh9/symbol.png'),
  ('Poing de Fusion', 'FST', 'Épée & Bouclier', '2021-11-12', 284, 'https://assets.tcgdex.net/fr/swsh/swsh8/logo.png', 'https://assets.tcgdex.net/univ/swsh/swsh8/symbol.png'),
  ('Célébrations', 'CEL', 'Épée & Bouclier', '2021-10-08', 50, 'https://assets.tcgdex.net/fr/swsh/cel25/logo.png', 'https://assets.tcgdex.net/univ/swsh/cel25/symbol.png'),
  ('Évolution Céleste', 'EVS', 'Épée & Bouclier', '2021-08-27', 237, 'https://assets.tcgdex.net/fr/swsh/swsh7/logo.png', 'https://assets.tcgdex.net/univ/swsh/swsh7/symbol.png'),
  ('Règne de Glace', 'CRE', 'Épée & Bouclier', '2021-06-18', 233, 'https://assets.tcgdex.net/fr/swsh/swsh6/logo.png', 'https://assets.tcgdex.net/univ/swsh/swsh6/symbol.png'),
  ('Styles de Combat', 'BST', 'Épée & Bouclier', '2021-03-19', 183, 'https://assets.tcgdex.net/fr/swsh/swsh5/logo.png', 'https://assets.tcgdex.net/univ/swsh/swsh5/symbol.png'),
  ('Destinées Radieuses', 'SHF', 'Épée & Bouclier', '2021-02-19', 195, 'https://assets.tcgdex.net/fr/swsh/swsh4.5/logo.png', 'https://assets.tcgdex.net/univ/swsh/swsh4.5/symbol.png'),
  ('Voltage Éclatant', 'VIV', 'Épée & Bouclier', '2020-11-13', 203, 'https://assets.tcgdex.net/fr/swsh/swsh4/logo.png', 'https://assets.tcgdex.net/univ/swsh/swsh4/symbol.png'),
  ('La Voie du Maître', 'CPA', 'Épée & Bouclier', '2020-09-25', 80, 'https://assets.tcgdex.net/fr/swsh/swsh3.5/logo.png', 'https://assets.tcgdex.net/univ/swsh/swsh3.5/symbol.png'),
  ('Ténèbres Embrasées', 'DAA', 'Épée & Bouclier', '2020-08-14', 201, 'https://assets.tcgdex.net/fr/swsh/swsh3/logo.png', 'https://assets.tcgdex.net/univ/swsh/swsh3/symbol.png'),
  ('Clash des Rebelles', 'RCL', 'Épée & Bouclier', '2020-05-01', 209, 'https://assets.tcgdex.net/fr/swsh/swsh2/logo.png', 'https://assets.tcgdex.net/univ/swsh/swsh2/symbol.png'),
  ('Épée et Bouclier', 'SSH', 'Épée & Bouclier', '2020-02-07', 216, 'https://assets.tcgdex.net/fr/swsh/swsh1/logo.png', 'https://assets.tcgdex.net/univ/swsh/swsh1/symbol.png'),
  ('Énergies Épée et Bouclier', null, 'Épée & Bouclier', '2020-02-01', 17, null, null),
  ('Promos Épée et Bouclier', null, 'Épée & Bouclier', '2019-11-15', 307, 'https://assets.tcgdex.net/fr/swsh/swshp/logo.png', 'https://assets.tcgdex.net/univ/swsh/swshp/symbol.png'),
  ('Destinées Occultes', 'HIF', 'Soleil & Lune', '2019-11-01', 163, 'https://assets.tcgdex.net/fr/sm/sm115/logo.png', 'https://assets.tcgdex.net/univ/sm/sm115/symbol.png'),
  ('Éclipse Cosmique', 'CEC', 'Soleil & Lune', '2019-11-01', 272, 'https://assets.tcgdex.net/fr/sm/sm12/logo.png', 'https://assets.tcgdex.net/univ/sm/sm12/symbol.png'),
  ('Harmonie des Esprits', 'UNM', 'Soleil & Lune', '2019-08-02', 261, 'https://assets.tcgdex.net/fr/sm/sm11/logo.png', 'https://assets.tcgdex.net/univ/sm/sm11/symbol.png'),
  ('Alliance Infaillible', 'UNB', 'Soleil & Lune', '2019-05-03', 238, 'https://assets.tcgdex.net/fr/sm/sm10/logo.png', 'https://assets.tcgdex.net/univ/sm/sm10/symbol.png'),
  ('Détective Pikachu', 'DET', 'Soleil & Lune', '2019-04-01', 18, 'https://assets.tcgdex.net/fr/sm/det1/logo.png', 'https://assets.tcgdex.net/univ/sm/det1/symbol.png'),
  ('Duo de Choc', 'TEU', 'Soleil & Lune', '2019-02-01', 198, 'https://assets.tcgdex.net/fr/sm/sm9/logo.png', 'https://assets.tcgdex.net/univ/sm/sm9/symbol.png'),
  ('Tonnerre Perdu', 'LOT', 'Soleil & Lune', '2018-11-02', 239, 'https://assets.tcgdex.net/fr/sm/sm8/logo.png', 'https://assets.tcgdex.net/univ/sm/sm8/symbol.png'),
  ('Majesté des Dragons', 'DRM', 'Soleil & Lune', '2018-09-07', 80, 'https://assets.tcgdex.net/fr/sm/sm7.5/logo.png', null),
  ('Tempête Céleste', 'CES', 'Soleil & Lune', '2018-08-03', 187, 'https://assets.tcgdex.net/fr/sm/sm7/logo.png', 'https://assets.tcgdex.net/univ/sm/sm7/symbol.png'),
  ('Lumière Interdite', 'FLI', 'Soleil & Lune', '2018-05-04', 150, 'https://assets.tcgdex.net/fr/sm/sm6/logo.png', 'https://assets.tcgdex.net/univ/sm/sm6/symbol.png'),
  ('Ultra-Prisme', 'UPR', 'Soleil & Lune', '2018-02-02', 178, 'https://assets.tcgdex.net/fr/sm/sm5/logo.png', 'https://assets.tcgdex.net/univ/sm/sm5/symbol.png'),
  ('Invasion Carmin', 'CIN', 'Soleil & Lune', '2017-11-03', 126, 'https://assets.tcgdex.net/fr/sm/sm4/logo.png', 'https://assets.tcgdex.net/univ/sm/sm4/symbol.png'),
  ('Légendes Brillantes', 'SLG', 'Soleil & Lune', '2017-10-06', 81, 'https://assets.tcgdex.net/fr/sm/sm3.5/logo.png', null),
  ('Ombres Ardentes', 'BUS', 'Soleil & Lune', '2017-08-04', 177, 'https://assets.tcgdex.net/fr/sm/sm3/logo.png', 'https://assets.tcgdex.net/univ/sm/sm3/symbol.png'),
  ('Kit du Dresseur SL (Lougarox)', 'TK10L', 'Soleil & Lune', '2017-06-01', 30, null, null),
  ('Kit du Dresseur SL (Raichu d''Alola)', 'TK10A', 'Soleil & Lune', '2017-06-01', 30, null, null),
  ('Gardiens Ascendants', 'GRI', 'Soleil & Lune', '2017-05-05', 180, 'https://assets.tcgdex.net/fr/sm/sm2/logo.png', 'https://assets.tcgdex.net/univ/sm/sm2/symbol.png'),
  ('Soleil et Lune', 'SUM', 'Soleil & Lune', '2017-02-03', 173, 'https://assets.tcgdex.net/fr/sm/sm1/logo.png', 'https://assets.tcgdex.net/univ/sm/sm1/symbol.png'),
  ('Énergies Soleil et Lune', null, 'Soleil & Lune', '2017-02-01', 18, null, null),
  ('Promos Soleil et Lune', 'SMP', 'Soleil & Lune', '2016-11-01', 196, 'https://assets.tcgdex.net/en/sm/smp/logo.png', 'https://assets.tcgdex.net/univ/sm/smp/symbol.png'),
  ('Évolutions', 'EVO', 'XY', '2016-11-02', 113, 'https://assets.tcgdex.net/fr/xy/xy12/logo.png', 'https://assets.tcgdex.net/univ/xy/xy12/symbol.png'),
  ('Offensive Vapeur', 'STS', 'XY', '2016-08-03', 116, 'https://assets.tcgdex.net/fr/xy/xy11/logo.png', 'https://assets.tcgdex.net/univ/xy/xy11/symbol.png'),
  ('Kit du Dresseur XY (Pikachu Catcheur)', 'TK9P', 'XY', '2016-07-01', 30, null, null),
  ('Kit du Dresseur XY (Suicune)', 'TK9S', 'XY', '2016-07-01', 30, null, null),
  ('Impact des Destins', 'FCO', 'XY', '2016-05-02', 129, 'https://assets.tcgdex.net/fr/xy/xy10/logo.png', 'https://assets.tcgdex.net/univ/xy/xy10/symbol.png'),
  ('Générations', 'GEN', 'XY', '2016-02-22', 117, 'https://assets.tcgdex.net/fr/xy/g1/logo.png', 'https://assets.tcgdex.net/univ/xy/g1/symbol.png'),
  ('Rupture TURBO', 'BKP', 'XY', '2016-02-03', 126, 'https://assets.tcgdex.net/fr/xy/xy9/logo.png', 'https://assets.tcgdex.net/univ/xy/xy9/symbol.png'),
  ('Impulsion TURBO', 'BKT', 'XY', '2015-11-04', 165, 'https://assets.tcgdex.net/fr/xy/xy8/logo.png', 'https://assets.tcgdex.net/univ/xy/xy8/symbol.png'),
  ('Kit du Dresseur XY (Latias)', 'TK8A', 'XY', '2015-11-01', 30, null, null),
  ('Kit du Dresseur XY (Latios)', 'TK8O', 'XY', '2015-11-01', 30, null, null),
  ('Origines Antiques', 'AOR', 'XY', '2015-08-12', 101, 'https://assets.tcgdex.net/fr/xy/xy7/logo.png', 'https://assets.tcgdex.net/univ/xy/xy7/symbol.png'),
  ('Kit du Dresseur XY (Scalproie)', 'TK7A', 'XY', '2015-07-01', 30, null, null),
  ('Kit du Dresseur XY (Grodoudou)', 'TK7B', 'XY', '2015-07-01', 30, null, null),
  ('Ciel Rugissant', 'ROS', 'XY', '2015-05-06', 112, 'https://assets.tcgdex.net/fr/xy/xy6/logo.png', 'https://assets.tcgdex.net/univ/xy/xy6/symbol.png'),
  ('Double Danger', 'DCR', 'XY', '2015-03-25', 34, 'https://assets.tcgdex.net/fr/xy/dc1/logo.png', 'https://assets.tcgdex.net/univ/xy/dc1/symbol.png'),
  ('Primo-Choc', 'PRC', 'XY', '2015-02-04', 164, 'https://assets.tcgdex.net/fr/xy/xy5/logo.png', 'https://assets.tcgdex.net/univ/xy/xy5/symbol.png'),
  ('Vigueur Spectrale', 'PHF', 'XY', '2014-11-05', 124, 'https://assets.tcgdex.net/fr/xy/xy4/logo.png', 'https://assets.tcgdex.net/univ/xy/xy4/symbol.png'),
  ('Poings Furieux', 'FFI', 'XY', '2014-08-13', 114, 'https://assets.tcgdex.net/fr/xy/xy3/logo.png', 'https://assets.tcgdex.net/univ/xy/xy3/symbol.png'),
  ('Kit du Dresseur XY (Nymphali)', 'TK6S', 'XY', '2014-07-01', 30, null, null),
  ('Kit du Dresseur XY (Bruyverne)', 'TK6N', 'XY', '2014-07-01', 30, null, null),
  ('Étincelles', 'FLF', 'XY', '2014-05-07', 110, 'https://assets.tcgdex.net/fr/xy/xy2/logo.png', 'https://assets.tcgdex.net/univ/xy/xy2/symbol.png'),
  ('XY', 'XY', 'XY', '2014-02-05', 146, 'https://assets.tcgdex.net/fr/xy/xy1/logo.png', 'https://assets.tcgdex.net/univ/xy/xy1/symbol.png'),
  ('Bienvenue à Kalos', 'KSS', 'XY', '2013-11-08', 39, 'https://assets.tcgdex.net/fr/xy/xy0/logo.png', 'https://assets.tcgdex.net/univ/xy/xy0/symbol.png'),
  ('Promos X&Y', 'XYP', 'XY', '2013-10-12', 211, 'https://assets.tcgdex.net/en/xy/xyp/logo.png', 'https://assets.tcgdex.net/univ/xy/xyp/symbol.png'),
  ('Explosion Plasma', 'PLB', 'Noir & Blanc', '2013-08-14', 105, 'https://assets.tcgdex.net/fr/bw/bw10/logo.png', 'https://assets.tcgdex.net/univ/bw/bw10/symbol.png'),
  ('Glaciation Plasma', 'PLF', 'Noir & Blanc', '2013-05-08', 122, 'https://assets.tcgdex.net/fr/bw/bw9/logo.png', 'https://assets.tcgdex.net/univ/bw/bw9/symbol.png'),
  ('Tempête Plasma', 'PLS', 'Noir & Blanc', '2013-02-06', 138, 'https://assets.tcgdex.net/fr/bw/bw8/logo.png', 'https://assets.tcgdex.net/univ/bw/bw8/symbol.png'),
  ('Frontières Franchies', 'BCR', 'Noir & Blanc', '2012-11-07', 153, 'https://assets.tcgdex.net/fr/bw/bw7/logo.png', 'https://assets.tcgdex.net/univ/bw/bw7/symbol.png'),
  ('Coffre des Dragons', 'DRV', 'Noir & Blanc', '2012-09-01', 21, 'https://assets.tcgdex.net/fr/bw/dv1/logo.png', 'https://assets.tcgdex.net/univ/bw/dv1/symbol.png'),
  ('Dragons Exaltés', 'DRX', 'Noir & Blanc', '2012-08-15', 128, 'https://assets.tcgdex.net/fr/bw/bw6/logo.png', 'https://assets.tcgdex.net/univ/bw/bw6/symbol.png'),
  ('Explorateurs Obscurs', 'DEX', 'Noir & Blanc', '2012-05-09', 111, 'https://assets.tcgdex.net/fr/bw/bw5/logo.png', 'https://assets.tcgdex.net/univ/bw/bw5/symbol.png'),
  ('Destinées Futures', 'NXD', 'Noir & Blanc', '2012-02-08', 103, 'https://assets.tcgdex.net/fr/bw/bw4/logo.png', 'https://assets.tcgdex.net/univ/bw/bw4/symbol.png'),
  ('Nobles Victoires', 'NVI', 'Noir & Blanc', '2011-11-16', 102, 'https://assets.tcgdex.net/fr/bw/bw3/logo.png', 'https://assets.tcgdex.net/univ/bw/bw3/symbol.png'),
  ('Kit du Dresseur NB (Excadrill)', 'TK5E', 'Noir & Blanc', '2011-11-01', 30, null, null),
  ('Kit du Dresseur NB (Zoroark)', 'TK5Z', 'Noir & Blanc', '2011-11-01', 30, null, null),
  ('Pouvoirs Émergents', 'EP', 'Noir & Blanc', '2011-08-31', 98, 'https://assets.tcgdex.net/fr/bw/bw2/logo.png', 'https://assets.tcgdex.net/univ/bw/bw2/symbol.png'),
  ('Promos Noir et Blanc', 'BWP', 'Noir & Blanc', '2011-03-01', 89, 'https://assets.tcgdex.net/en/bw/bwp/logo.png', 'https://assets.tcgdex.net/univ/bw/bwp/symbol.png'),
  ('Noir & Blanc', 'BLW', 'Noir & Blanc', '2011-03-01', 115, 'https://assets.tcgdex.net/fr/bw/bw1/logo.png', 'https://assets.tcgdex.net/univ/bw/bw1/symbol.png'),
  ('L''Appel des Légendes', 'COL', 'L''Appel des Légendes', '2011-02-09', 106, 'https://assets.tcgdex.net/fr/col/col1/logo.png', 'https://assets.tcgdex.net/univ/col/col1/symbol.png'),
  ('Triomphe', 'TRI', 'HeartGold SoulSilver', '2010-11-03', 103, 'https://assets.tcgdex.net/fr/hgss/hgss4/logo.png', 'https://assets.tcgdex.net/univ/hgss/hgss4/symbol.png'),
  ('Pikachu World Collection 2010', null, 'HeartGold SoulSilver', '2010-11-01', 7, null, null),
  ('Indomptable', 'UND', 'HeartGold SoulSilver', '2010-08-18', 91, 'https://assets.tcgdex.net/fr/hgss/hgss3/logo.png', 'https://assets.tcgdex.net/univ/hgss/hgss3/symbol.png'),
  ('Déchaînement', 'UL', 'HeartGold SoulSilver', '2010-05-12', 96, 'https://assets.tcgdex.net/fr/hgss/hgss2/logo.png', 'https://assets.tcgdex.net/univ/hgss/hgss2/symbol.png'),
  ('Kit du Dresseur HS (Léviator)', 'TK4G', 'HeartGold SoulSilver', '2010-05-01', 30, null, null),
  ('Kit du Dresseur HS (Raichu)', 'TK4R', 'HeartGold SoulSilver', '2010-05-01', 30, null, null),
  ('HeartGold SoulSilver', 'HS', 'HeartGold SoulSilver', '2010-02-10', 124, 'https://assets.tcgdex.net/fr/hgss/hgss1/logo.png', 'https://assets.tcgdex.net/univ/hgss/hgss1/symbol.png'),
  ('Promos HeartGold SoulSilver', null, 'HeartGold SoulSilver', '2010-02-11', 25, 'https://assets.tcgdex.net/en/hgss/hgssp/logo.png', 'https://assets.tcgdex.net/univ/hgss/hgssp/symbol.png'),
  ('Pokémon Rumble', null, 'Platine', '2009-12-01', 16, null, null),
  ('Arceus', null, 'Platine', '2009-11-01', 111, null, null),
  ('Rivaux Émergeants', 'RR', 'Platine', '2009-08-01', 120, 'https://assets.tcgdex.net/fr/pl/pl2/logo.png', 'https://assets.tcgdex.net/univ/pl/pl2/symbol.png'),
  ('Vainqueurs Suprêmes', 'SV', 'Platine', '2009-05-01', 153, 'https://assets.tcgdex.net/fr/pl/pl3/logo.png', 'https://assets.tcgdex.net/univ/pl/pl3/symbol.png'),
  ('Platine', 'PL', 'Platine', '2009-02-11', 133, 'https://assets.tcgdex.net/fr/pl/pl1/logo.png', 'https://assets.tcgdex.net/univ/pl/pl1/symbol.png'),
  ('Tempête', 'SF', 'Diamant & Perle', '2009-02-01', 106, 'https://assets.tcgdex.net/fr/dp/dp7/logo.png', 'https://assets.tcgdex.net/univ/dp/dp7/symbol.png'),
  ('Éveil des Légendes', 'LA', 'Diamant & Perle', '2008-11-01', 146, 'https://assets.tcgdex.net/fr/dp/dp6/logo.png', 'https://assets.tcgdex.net/univ/dp/dp6/symbol.png'),
  ('Aube Majestueuse', 'MD', 'Diamant & Perle', '2008-08-01', 100, 'https://assets.tcgdex.net/fr/dp/dp5/logo.png', 'https://assets.tcgdex.net/univ/dp/dp5/symbol.png'),
  ('Duels au Sommet', 'GE', 'Diamant & Perle', '2008-05-01', 106, 'https://assets.tcgdex.net/fr/dp/dp4/logo.png', 'https://assets.tcgdex.net/univ/dp/dp4/symbol.png'),
  ('Merveilles Secrètes', 'SW', 'Diamant & Perle', '2007-11-01', 132, 'https://assets.tcgdex.net/fr/dp/dp3/logo.png', 'https://assets.tcgdex.net/univ/dp/dp3/symbol.png'),
  ('Kit du Dresseur DP (Manaphy)', 'TK3M', 'Diamant & Perle', '2007-11-01', 12, null, null),
  ('Kit du Dresseur DP (Lucario)', 'TK3L', 'Diamant & Perle', '2007-11-01', 11, null, null),
  ('Trésors Mystérieux', 'MT', 'Diamant & Perle', '2007-08-01', 124, 'https://assets.tcgdex.net/fr/dp/dp2/logo.png', 'https://assets.tcgdex.net/univ/dp/dp2/symbol.png'),
  ('Promos Diamant et Perle', null, 'Diamant & Perle', '2007-08-01', 53, 'https://assets.tcgdex.net/en/dp/dpp/logo.png', 'https://assets.tcgdex.net/univ/dp/dpp/symbol.png'),
  ('Diamant & Perle', 'DP', 'Diamant & Perle', '2007-05-01', 130, 'https://assets.tcgdex.net/en/dp/dp1/logo.png', 'https://assets.tcgdex.net/univ/dp/dp1/symbol.png'),
  ('Promos Nintendo', null, 'EX', '2007-03-01', 50, 'https://assets.tcgdex.net/en/pop/np/logo.png', 'https://assets.tcgdex.net/univ/pop/np/symbol.png'),
  ('Gardiens du Pouvoir', 'PK', 'EX', '2006-11-01', 108, 'https://assets.tcgdex.net/fr/ex/ex16/logo.png', 'https://assets.tcgdex.net/univ/ex/ex16/symbol.png'),
  ('Île des Dragons', 'DF', 'EX', '2006-11-08', 101, 'https://assets.tcgdex.net/fr/ex/ex15/logo.png', 'https://assets.tcgdex.net/univ/ex/ex15/symbol.png'),
  ('Créateurs de Légendes', 'LM', 'EX', '2006-08-01', 93, 'https://assets.tcgdex.net/en/ex/ex12/logo.png', 'https://assets.tcgdex.net/univ/ex/ex12/symbol.png'),
  ('Fantômes Holon', 'HP', 'EX', '2006-05-03', 111, 'https://assets.tcgdex.net/fr/ex/ex13/logo.png', 'https://assets.tcgdex.net/univ/ex/ex13/symbol.png'),
  ('Kit du Dresseur EX 2 (Posipi)', 'TK2P', 'EX', '2006-03-01', 12, null, null),
  ('Kit du Dresseur EX 2 (Négapi)', 'TK2M', 'EX', '2006-03-01', 12, null, null),
  ('Espèces Delta', 'DS', 'EX', '2006-02-01', 114, 'https://assets.tcgdex.net/fr/ex/ex11/logo.png', 'https://assets.tcgdex.net/univ/ex/ex11/symbol.png'),
  ('Forces Cachées', 'UF', 'EX', '2005-11-01', 145, 'https://assets.tcgdex.net/fr/ex/ex10/logo.png', 'https://assets.tcgdex.net/univ/ex/ex10/symbol.png'),
  ('Gardiens de Cristal', 'CG', 'EX', '2005-08-01', 100, 'https://assets.tcgdex.net/fr/ex/ex14/logo.png', 'https://assets.tcgdex.net/univ/ex/ex14/symbol.png'),
  ('Tempête de Sable', 'SS', 'EX', '2005-05-01', 100, 'https://assets.tcgdex.net/fr/ex/ex2/logo.png', 'https://assets.tcgdex.net/univ/ex/ex2/symbol.png'),
  ('Émeraude', 'EM', 'EX', '2005-05-09', 107, 'https://assets.tcgdex.net/fr/ex/ex9/logo.png', 'https://assets.tcgdex.net/univ/ex/ex9/symbol.png'),
  ('Deoxys', 'DX', 'EX', '2005-02-01', 108, 'https://assets.tcgdex.net/fr/ex/ex8/logo.png', 'https://assets.tcgdex.net/univ/ex/ex8/symbol.png'),
  ('Rouge Feu & Vert Feuille', 'RG', 'EX', '2004-08-01', 116, 'https://assets.tcgdex.net/fr/ex/ex6/logo.png', 'https://assets.tcgdex.net/univ/ex/ex6/symbol.png'),
  ('Légendes Oubliées', 'HL', 'EX', '2004-06-01', 102, 'https://assets.tcgdex.net/fr/ex/ex5/logo.png', 'https://assets.tcgdex.net/univ/ex/ex5/symbol.png'),
  ('Kit du Dresseur EX (Latias)', 'TK1A', 'EX', '2004-06-01', 10, null, null),
  ('Kit du Dresseur EX (Latios)', 'TK1O', 'EX', '2004-06-01', 10, null, null),
  ('Dragon', 'DR', 'EX', '2003-11-24', 100, 'https://assets.tcgdex.net/fr/ex/ex3/logo.png', 'https://assets.tcgdex.net/univ/ex/ex3/symbol.png'),
  ('Team Magma vs Team Aqua', 'MA', 'EX', '2003-09-01', 97, 'https://assets.tcgdex.net/fr/ex/ex4/logo.png', 'https://assets.tcgdex.net/univ/ex/ex4/symbol.png'),
  ('Rubis & Saphir', 'RS', 'EX', '2003-06-01', 109, 'https://assets.tcgdex.net/fr/ex/ex1/logo.png', 'https://assets.tcgdex.net/univ/ex/ex1/symbol.png'),
  ('Aquapolis', 'AQ', 'Wizards', '2003-01-15', 190, 'https://assets.tcgdex.net/fr/ecard/ecard2/logo.png', 'https://assets.tcgdex.net/univ/ecard/ecard2/symbol.png'),
  ('Expédition', 'EX', 'Wizards', '2002-09-15', 165, 'https://assets.tcgdex.net/fr/ecard/ecard1/logo.png', 'https://assets.tcgdex.net/univ/ecard/ecard1/symbol.png'),
  ('Neo Destiny', 'N4', 'Wizards', '2002-02-28', 113, 'https://assets.tcgdex.net/fr/neo/neo4/logo.png', 'https://assets.tcgdex.net/univ/neo/neo4/symbol.png'),
  ('Neo Revelation', 'N3', 'Wizards', '2001-09-21', 66, 'https://assets.tcgdex.net/fr/neo/neo3/logo.png', 'https://assets.tcgdex.net/univ/neo/neo3/symbol.png'),
  ('Neo Discovery', 'N2', 'Wizards', '2001-06-01', 75, 'https://assets.tcgdex.net/fr/neo/neo2/logo.png', 'https://assets.tcgdex.net/univ/neo/neo2/symbol.png'),
  ('Neo Genesis', 'N1', 'Wizards', '2000-12-16', 111, 'https://assets.tcgdex.net/fr/neo/neo1/logo.png', 'https://assets.tcgdex.net/univ/neo/neo1/symbol.png'),
  ('Pikachu World Collection', null, 'Wizards', '2000-09-01', 6, null, null),
  ('Team Rocket', 'RO', 'Wizards', '2000-04-24', 83, 'https://assets.tcgdex.net/fr/base/base5/logo.png', 'https://assets.tcgdex.net/univ/base/base5/symbol.png'),
  ('Fossile', 'FO', 'Wizards', '1999-10-10', 62, 'https://assets.tcgdex.net/fr/base/base3/logo.png', 'https://assets.tcgdex.net/univ/base/base3/symbol.png'),
  ('Jungle', 'JU', 'Wizards', '1999-06-16', 64, 'https://assets.tcgdex.net/fr/base/base2/logo.png', 'https://assets.tcgdex.net/univ/base/base2/symbol.png'),
  ('Set de base', 'BS', 'Wizards', '1999-01-09', 102, 'https://assets.tcgdex.net/en/base/base1/logo.png', null),
  ('Promos Wizards', null, 'Wizards', '1999-01-01', 53, 'https://assets.tcgdex.net/en/base/basep/logo.png', 'https://assets.tcgdex.net/univ/base/basep/symbol.png'),
  ('2026 Promo McDonald''s', null, 'McDonald''s', '2026-11-01', 15, null, null),
  ('2024 Promo McDonald''s', 'MCD24', 'McDonald''s', '2024-12-04', 15, null, null),
  ('2023 Promo McDonald''s', 'MCD23', 'McDonald''s', '2023-08-01', 15, null, null),
  ('2022 Promo McDonald''s', 'MCD22', 'McDonald''s', '2022-08-03', 15, null, null),
  ('2021 Promo McDonald''s', 'MCD21', 'McDonald''s', '2021-02-09', 25, null, null),
  ('2019 Promo McDonald''s', null, 'McDonald''s', '2019-10-30', 41, null, null),
  ('2018 Promo McDonald''s', null, 'McDonald''s', '2018-06-13', 40, null, null),
  ('2017 Promo McDonald''s', 'MCD17', 'McDonald''s', '2017-08-03', 12, null, null),
  ('2016 Promo McDonald''s', 'MCD16', 'McDonald''s', '2016-08-20', 12, null, null),
  ('2015 Promo McDonald''s', 'MCD15', 'McDonald''s', '2015-11-27', 12, null, null),
  ('2014 Promo McDonald''s', 'MCD14', 'McDonald''s', '2014-05-23', 12, null, null),
  ('2013 Promo McDonald''s', null, 'McDonald''s', '2013-11-01', 12, null, null),
  ('2012 Promo McDonald''s', 'MCD12', 'McDonald''s', '2012-06-15', 12, null, null),
  ('2011 Promo McDonald''s', 'MCD11', 'McDonald''s', '2011-06-17', 12, null, null)
) as v(nom, code, bloc, date_sortie, nb_cartes, logo_url, symbole_url)
join public.bloc b on b.nom = v.bloc;

commit;
