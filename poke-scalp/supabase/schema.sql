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
create type public.flux_operation as enum ('scalp', 'collection', 'random');
create type public.statut_produit as enum ('pending', 'approved');
create type public.role_groupe as enum ('createur', 'membre');
-- Label d'une carte gradée (proposé par certaines sociétés, ex. CCC).
create type public.label_gradation as enum ('gold', 'black');
-- Langue d'un article (scellé, booster, carte).
create type public.langue_article as enum ('fr', 'en', 'ja');

-- =====================================================================
-- 2. Tables
-- =====================================================================
create table public.profil (
  id_user                uuid primary key references auth.users (id) on delete cascade,
  pseudo                 text not null check (pseudo ~ '^[A-Za-z0-9_-]{3,30}$'),
  is_admin               boolean not null default false,
  -- Masque l'investissement dans le leaderboard des groupes.
  masquer_investissement boolean not null default false,
  -- Option « Random » : achat-revente d'objets sans rapport avec Pokémon (flux random).
  random_actif           boolean not null default false,
  created_at             timestamptz not null default now()
);
-- Pseudo unique sans tenir compte des majuscules.
create unique index profil_pseudo_unique on public.profil (lower(pseudo));

create table public.type_item (
  id_type_item     uuid primary key default gen_random_uuid(),
  libelle          text not null unique check (char_length(trim(libelle)) between 1 and 50),
  -- true pour "Carte" et "Random" : le nom précis est obligatoire dans operation.nom_libre.
  nom_libre_requis boolean not null default false,
  -- Précision d'un type principal (ex. ETB, Display, Coffret -> Scellé).
  -- null = type principal (Scellé, Booster, Carte, Autre, Random).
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
  nom         text not null check (char_length(trim(nom)) between 1 and 100),
  -- Code officiel (ex. PBL), facultatif.
  code        text check (code is null or char_length(trim(code)) between 1 and 10),
  id_bloc     uuid references public.bloc (id_bloc),
  date_sortie date,
  nb_cartes   integer check (nb_cartes is null or nb_cartes > 0),
  logo_url    text check (logo_url is null or logo_url ~ '^(https://|/logos/)'),
  symbole_url text check (symbole_url is null or symbole_url ~ '^(https://|/logos/)'),
  -- Catalogues de photos : extension TCGdex (cartes) et groupe TCGplayer (produits scellés).
  tcgdex_id   text check (tcgdex_id is null or tcgdex_id ~ '^[a-z0-9.-]{1,30}$'),
  tcgplayer_group_id integer check (tcgplayer_group_id is null or tcgplayer_group_id > 0),
  -- Sous-set de cartes vendu avec l'extension (Collection Classique, Galerie de Dresseurs, Coffret Étincelant...).
  tcgdex_complement text check (tcgdex_complement is null or tcgdex_complement ~ '^[a-z0-9.-]{1,30}$'),
  tcgplayer_complement integer check (tcgplayer_complement is null or tcgplayer_complement > 0),
  -- true : extension japonaise (groupe du catalogue japonais de TCGplayer) ; false : extension française et anglaise.
  japonaise   boolean not null default false,
  -- Extension française chez Valo.Data (prix du marché), voir la fin du fichier.
  valo_id     integer,
  constraint serie_nom_unique unique (nom, japonaise)
);

create table public.source (
  id_source      uuid primary key default gen_random_uuid(),
  libelle        text not null check (char_length(trim(libelle)) between 1 and 50),
  est_plateforme boolean not null default false,
  -- null : source commune ; sinon ajoutée par un utilisateur, visible par lui seul (voir creer_source()).
  created_by     uuid references public.profil (id_user) on delete cascade
);
create unique index source_libelle_unique on public.source (lower(libelle), created_by) nulls not distinct;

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
  -- Photo du produit (TCGdex ou TCGplayer uniquement), reprise par ses opérations sans photo.
  image_url    text check (image_url is null or image_url ~ '^https://(assets\.tcgdex\.net|tcgplayer-cdn\.tcgplayer\.com)/'),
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
  -- Photo choisie pour l'article (null = celle du produit).
  image_url      text check (image_url is null or image_url ~ '^https://(assets\.tcgdex\.net|tcgplayer-cdn\.tcgplayer\.com)/'),
  -- Photo prise par l'utilisateur : chemin dans le bucket privé "photos", dans son propre dossier.
  photo_perso    text,
  -- Départage les achats du même jour pour le FIFO.
  created_at     timestamptz not null default now(),
  -- Achat d'une carte gradée : prix payé pour la gradation, déjà compris dans prix_unitaire (0 sinon).
  prix_gradation numeric(10, 2) not null default 0,
  -- Achat d'une carte : photo du dos prise par l'utilisateur (même règle que photo_perso).
  photo_perso_dos text,
  -- Achat Collection d'un scellé / booster : nombre d'articles ouverts, sortis du stock (0 sinon).
  quantite_ouverte integer not null default 0,
  -- Achat Collection d'une carte : false = gardée seulement pour le Set (classeur), absente du stock Collection.
  afficher_collection boolean not null default true,
  -- Langue de l'article (toujours « fr » pour les types Autre et Random).
  langue public.langue_article not null default 'fr',
  -- Carte de booster : article ouvert dont elle vient, choisi quand rien n'a été ouvert dans sa propre série.
  id_ouverture uuid references public.operation (id_operation) on delete set null,
  -- Une carte loose n'a ni note ni label.
  constraint operation_gradation_check
    check (id_gradation is not null or (note_gradation is null and label_gradation is null)),
  constraint operation_photo_perso_check
    check (photo_perso is null or (
      photo_perso ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg)$' and split_part(photo_perso, '/', 1) = id_user::text
    )),
  constraint operation_photo_perso_dos_check
    check (photo_perso_dos is null or (
      type_operation = 'achat'
      and photo_perso_dos ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg)$' and split_part(photo_perso_dos, '/', 1) = id_user::text
    )),
  constraint operation_prix_gradation_check
    check (prix_gradation >= 0 and prix_gradation <= prix_unitaire
           and (prix_gradation = 0 or (type_operation = 'achat' and id_gradation is not null))),
  constraint operation_quantite_ouverte_check
    check (quantite_ouverte >= 0 and quantite_ouverte <= quantite
           and (quantite_ouverte = 0 or (type_operation = 'achat' and flux = 'collection'))),
  constraint operation_afficher_collection_check
    check (afficher_collection or (type_operation = 'achat' and flux = 'collection'))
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
-- Historique et première opération, tous flux confondus.
create index operation_user_date_idx  on public.operation (id_user, date_operation, id_operation);
create index operation_produit_idx    on public.operation (id_produit);
create index operation_source_idx     on public.operation (id_source);
create index operation_gradation_idx  on public.operation (id_gradation);
create index operation_serie_idx      on public.operation (id_serie);
create index operation_ouverture_idx  on public.operation (id_ouverture) where id_ouverture is not null;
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
-- L'app ne demande plus le pseudo à l'inscription : il est provisoire (joueur_xxxxxx) jusqu'à la page de bienvenue.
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
  v_random       boolean;
  v_autre        boolean;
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

  select t.nom_libre_requis, t.libelle = 'Random', 'Autre' in (t.libelle, coalesce(tp.libelle, ''))
    into v_requis, v_random, v_autre
  from public.type_item t
  left join public.type_item tp on tp.id_type_item = t.id_parent
  where t.id_type_item = v_produit.id_type_item;
  -- La langue ne concerne que les scellés, les boosters et les cartes.
  if v_random or v_autre then
    new.langue := 'fr';
  end if;

  -- Random : un nom suffit (ni série ni gradation), et l'option doit être activée dans le profil.
  if (new.flux = 'random') <> v_random then
    raise exception 'La catégorie Random est réservée aux objets Random, et inversement';
  end if;
  if v_random then
    if new.nom_libre is null then
      raise exception 'Le nom de l''objet est obligatoire';
    end if;
    if new.id_gradation is not null then
      raise exception 'La gradation ne concerne que les cartes';
    end if;
    new.id_serie := null;
    -- for share : l'option ne peut pas être désactivée pendant cet enregistrement.
    if (tg_op = 'INSERT' or new.flux <> old.flux) and not coalesce(
      (select random_actif from public.profil where id_user = new.id_user for share), false
    ) then
      raise exception 'Active d''abord la catégorie Random dans ton profil';
    end if;
  end if;

  if v_requis and new.nom_libre is null then
    raise exception 'Le nom de la carte est obligatoire pour ce produit';
  end if;
  if tg_op = 'UPDATE' and old.quantite_ouverte > 0 and new.flux <> old.flux then
    raise exception 'Remets d''abord en stock les articles ouverts de cet achat pour changer son flux';
  end if;
  if new.quantite_ouverte > 0 and (v_requis or new.type_operation <> 'achat' or new.flux <> 'collection') then
    raise exception 'Seul un scellé ou un booster acheté en Collection peut être ouvert';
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
  -- Le japonais a ses propres extensions ; le français et l'anglais partagent les leurs.
  if new.id_serie is not null and (new.langue = 'ja') is distinct from (
    select japonaise from public.serie where id_serie = new.id_serie
  ) then
    raise exception 'Cette extension n''existe pas dans la langue choisie';
  end if;

  if tg_op = 'UPDATE' and not v_fusion then
    if new.type_operation = 'achat' then
      select coalesce(sum(l.quantite), 0), min(v.date_operation)
        into v_quantite_lie, v_date_limite
      from public.lier l
      join public.operation v on v.id_operation = l.id_operation_vente
      where l.id_operation_achat = new.id_operation;

      if new.quantite < v_quantite_lie + new.quantite_ouverte then
        if new.quantite_ouverte > old.quantite_ouverte then
          raise exception 'Il ne reste que % article(s) de cet achat en stock',
            greatest(old.quantite - v_quantite_lie - old.quantite_ouverte, 0);
        end if;
        raise exception 'Quantité trop faible : % article(s) de cet achat sont déjà vendus ou ouverts',
          v_quantite_lie + new.quantite_ouverte;
      end if;

      if v_quantite_lie > 0 then
        if new.flux <> old.flux or new.id_produit <> old.id_produit
           or (v_requis and new.nom_libre is distinct from old.nom_libre)
           or new.id_gradation is distinct from old.id_gradation
           or new.note_gradation is distinct from old.note_gradation
           or new.label_gradation is distinct from old.label_gradation
           or new.langue <> old.langue
           or new.id_serie is distinct from old.id_serie then
          raise exception 'Cet achat est lié à des ventes : son flux, son produit, son nom, sa gradation, sa langue et sa série ne peuvent plus être modifiés';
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
           or new.langue <> old.langue
           or new.id_serie is distinct from old.id_serie then
          raise exception 'Modifie le flux, le produit, le nom, la gradation, la langue ou la série d''une vente avec la fonction modifier_vente';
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

-- Article ouvert d'une carte de booster : un de mes achats Collection ouverts. Retiré tout seul si la carte n'est plus
-- « Ouverte d'un booster ».
create function public.valider_ouverture()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.id_ouverture is null then
    return new;
  end if;
  if new.type_operation <> 'achat' or new.flux <> 'collection'
     or not exists (select 1 from public.source where id_source = new.id_source and libelle = 'Booster ouvert')
     or not exists (
       select 1 from public.produit p join public.type_item t on t.id_type_item = p.id_type_item
       where p.id_produit = new.id_produit and t.nom_libre_requis
     ) then
    new.id_ouverture := null;
    return new;
  end if;
  if (tg_op = 'INSERT' or new.id_ouverture is distinct from old.id_ouverture) and not exists (
    select 1 from public.operation a
    where a.id_operation = new.id_ouverture and a.id_user = new.id_user
      and a.type_operation = 'achat' and a.flux = 'collection' and a.quantite_ouverte > 0
  ) then
    raise exception 'Choisis un article que tu as ouvert';
  end if;
  return new;
end;
$$;

create trigger operation_valider_ouverture
  before insert or update on public.operation
  for each row execute function public.valider_ouverture();

-- L'option Random ne se désactive que s'il n'y a plus aucune opération Random (achat ou vente).
create function public.valider_option_random()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if exists (select 1 from public.operation where id_user = new.id_user and flux = 'random') then
    raise exception 'Impossible de désactiver Random : tu as encore des achats ou des ventes Random dans ton historique';
  end if;
  return new;
end;
$$;

create trigger profil_option_random
  before update on public.profil
  for each row when (old.random_actif and not new.random_actif)
  execute function public.valider_option_random();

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
  if v_achat.langue <> v_vente.langue then
    raise exception 'L''achat et la vente doivent être dans la même langue';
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

  if v_deja + new.quantite + v_achat.quantite_ouverte > v_achat.quantite then
    raise exception 'Stock insuffisant sur l''achat du % : % article(s) disponible(s)',
      v_achat.date_operation, greatest(v_achat.quantite - v_deja - v_achat.quantite_ouverte, 0);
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
  (o.quantite - coalesce(sum(l.quantite), 0) - o.quantite_ouverte)::integer as quantite_restante,
  o.quantite_ouverte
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
--   achat : quantite_vendue / quantite_restante (articles encore en stock, hors ouverts) / quantite_ouverte
--   vente : quantite_liee (articles rattachés à des achats) et cout_lie
--           (coût d'acquisition réel de ces articles, sans prix moyen)
--   prix_booster : carte tirée d'un booster (source « Booster ouvert », sans prix saisi) : ce qu'elle a coûté, calculé.
--           = articles ouverts (booster_total) ÷ cartes de booster (booster_cartes, vendues comprises), plus sa gradation.
--           Calcul par série : celle de la carte, ou celle de l'article ouvert choisi (id_ouverture). Article choisi sans
--           série : son prix est partagé entre les cartes qui lui sont liées.
--           null : autre achat, rien d'ouvert, ou moins de 5 cartes de booster notées par article ouvert de la série (minimum
--           levé quand l'article ouvert est choisi).
--           Ce prix n'est jamais une dépense : les articles ouverts y sont déjà comptés.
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
  case when o.type_operation = 'achat' then o.quantite - coalesce(va.quantite, 0) - o.quantite_ouverte end::integer as quantite_restante,
  case when o.type_operation = 'vente' then coalesce(lv.quantite, 0) end::integer              as quantite_liee,
  case when o.type_operation = 'vente' then coalesce(lv.cout, 0) end::numeric(12, 2)           as cout_lie,
  case when t.id_parent is not null then t.libelle end                 as sous_type_libelle,
  o.id_gradation,
  g.libelle                                                            as gradation_libelle,
  o.note_gradation,
  o.label_gradation,
  o.image_url,
  -- Photo affichée : celle de l'opération, sinon celle du produit.
  coalesce(o.image_url, p.image_url)                                   as image_affichee,
  o.photo_perso,
  o.prix_gradation,
  o.photo_perso_dos,
  o.quantite_ouverte,
  o.afficher_collection,
  o.langue,
  (o.prix_gradation + round(b.total / b.cartes, 2))::numeric(10, 2)     as prix_booster,
  b.total::numeric(12, 2)                                              as booster_total,
  b.cartes::integer                                                    as booster_cartes,
  o.id_ouverture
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
) lv on true
left join public.operation ouv on ouv.id_operation = o.id_ouverture
left join (
  select x.id_user, coalesce(xo.id_serie, xo.id_operation, x.id_serie, x.id_operation) as groupe,
         sum(x.quantite_ouverte) as ouverts,
         sum(x.quantite_ouverte * x.prix_unitaire) as total,
         sum(x.quantite) filter (where xt.nom_libre_requis and xs.libelle = 'Booster ouvert'
                                   and x.prix_unitaire = x.prix_gradation) as cartes
  from public.operation x
  join public.produit xp   on xp.id_produit = x.id_produit
  join public.type_item xt on xt.id_type_item = xp.id_type_item
  join public.source xs    on xs.id_source = x.id_source
  left join public.operation xo on xo.id_operation = x.id_ouverture
  where x.type_operation = 'achat' and x.flux = 'collection'
  group by 1, 2
) b on b.id_user = o.id_user and b.groupe = coalesce(ouv.id_serie, ouv.id_operation, o.id_serie) and b.total > 0
   -- Trop peu de cartes notées pour ce qui a été ouvert dans la série : pas de prix tout seul, sauf article choisi.
   and (b.cartes >= 5 * b.ouverts or ouv.id_operation is not null)
   and o.type_operation = 'achat' and o.flux = 'collection' and t.nom_libre_requis
   and src.libelle = 'Booster ouvert' and o.prix_unitaire = o.prix_gradation;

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
  p_image_url      text,
  p_photo_perso    text,
  p_liens          jsonb,
  p_langue         public.langue_article default 'fr'
)
returns uuid language plpgsql set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.operation
    (type_operation, flux, id_produit, id_source, quantite, prix_unitaire, date_operation, nom_libre, id_gradation,
     note_gradation, label_gradation, id_serie, image_url, photo_perso, langue)
  values
    ('vente', p_flux, p_id_produit, p_id_source, p_quantite, p_prix_unitaire, p_date_operation, p_nom_libre, p_id_gradation,
     p_note_gradation, p_label_gradation, p_id_serie, p_image_url, p_photo_perso, p_langue)
  returning id_operation into v_id;

  insert into public.lier (id_operation_vente, id_operation_achat, quantite)
  select v_id, (e ->> 'id_operation_achat')::uuid, (e ->> 'quantite')::integer
  from jsonb_array_elements(coalesce(p_liens, '[]'::jsonb)) as e;

  return v_id;
end;
$$;

-- Vend plusieurs articles d'un coup : même jour, même source. Tout ou rien : un seul refus annule toutes les ventes.
--   p_ventes : [{"prix_unitaire": 12.5, "liens": [{"id_operation_achat": "<uuid>", "quantite": 1}]}, ...] : une vente par
--   article. Son produit, sa série, sa gradation et sa photo sont ceux de l'achat ; valider_lien vérifie le reste.
create function public.enregistrer_ventes(p_id_source uuid, p_date_operation date, p_ventes jsonb)
returns integer language plpgsql set search_path = ''
as $$
declare
  v_vente jsonb;
  v_achat public.operation%rowtype;
  v_nb    integer := 0;
begin
  for v_vente in select e from jsonb_array_elements(p_ventes) as e loop
    select * into v_achat
    from public.operation
    where id_operation = (v_vente -> 'liens' -> 0 ->> 'id_operation_achat')::uuid
      and type_operation = 'achat'
      and id_user = (select auth.uid());
    if not found then
      raise exception 'Achat introuvable';
    end if;
    perform public.enregistrer_vente(
      v_achat.flux, v_achat.id_produit, p_id_source,
      (select sum((l ->> 'quantite')::integer)::integer from jsonb_array_elements(v_vente -> 'liens') as l),
      (v_vente ->> 'prix_unitaire')::numeric, p_date_operation, v_achat.nom_libre, v_achat.id_gradation,
      v_achat.note_gradation, v_achat.label_gradation, v_achat.id_serie, v_achat.image_url, null,
      v_vente -> 'liens', v_achat.langue
    );
    v_nb := v_nb + 1;
  end loop;
  return v_nb;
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
  p_image_url      text,
  p_photo_perso    text,
  p_liens          jsonb,
  p_langue         public.langue_article default 'fr'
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
    id_serie = p_id_serie,
    image_url = p_image_url,
    photo_perso = p_photo_perso,
    langue = p_langue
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

-- Administration : articles du type « Autre » (et de ses précisions), avec leur créateur et leur utilisation.
-- security definer : les opérations sont privées, seule cette fonction les compte. Elle ne renvoie rien
-- à un non-admin. En attente d'abord, puis les plus récents.
create function public.admin_articles_autre()
returns table (
  id_produit      uuid,
  nom             text,
  statut          public.statut_produit,
  type_libelle    text,
  id_serie        uuid,
  serie_nom       text,
  created_at      timestamptz,
  createur        text,
  nb_operations   integer,
  nb_utilisateurs integer
)
language sql stable security definer set search_path = ''
as $$
  select p.id_produit, p.nom, p.statut, t.libelle, p.id_serie, s.nom, p.created_at, pr.pseudo,
    (select count(*)::integer from public.operation o where o.id_produit = p.id_produit),
    (select count(distinct o.id_user)::integer from public.operation o where o.id_produit = p.id_produit)
  from public.produit p
  join public.type_item t on t.id_type_item = p.id_type_item
  left join public.type_item tp on tp.id_type_item = t.id_parent
  left join public.serie s on s.id_serie = p.id_serie
  left join public.profil pr on pr.id_user = p.created_by
  where public.is_admin() and 'Autre' in (t.libelle, tp.libelle)
  order by p.statut = 'pending' desc, p.created_at desc;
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
-- 9 bis. Ouvrir un scellé / booster acheté en Collection (p_quantite < 0 : le remettre en stock)
--    Incrément atomique ; le trigger valider_operation vérifie le stock restant.
-- =====================================================================
create function public.ouvrir_achat(p_id_operation uuid, p_quantite integer)
returns integer language plpgsql set search_path = ''
as $$
declare
  v_ouverte integer;
begin
  if p_quantite is null or p_quantite = 0 then
    raise exception 'Quantité invalide';
  end if;
  select quantite_ouverte into v_ouverte
  from public.operation
  where id_operation = p_id_operation and type_operation = 'achat'
  for update;
  if not found then
    raise exception 'Achat introuvable';
  end if;
  if v_ouverte + p_quantite < 0 then
    raise exception 'Seulement % article(s) de cet achat sont ouverts', v_ouverte;
  end if;
  update public.operation set quantite_ouverte = v_ouverte + p_quantite
  where id_operation = p_id_operation;
  return v_ouverte + p_quantite;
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
  public.enregistrer_vente(public.flux_operation, uuid, uuid, integer, numeric, date, text, uuid, numeric, public.label_gradation, uuid, text, text, jsonb, public.langue_article),
  public.enregistrer_ventes(uuid, date, jsonb),
  public.modifier_vente(uuid, public.flux_operation, uuid, uuid, integer, numeric, date, text, uuid, numeric, public.label_gradation, uuid, text, text, jsonb, public.langue_article),
  public.fusionner_produit(uuid, uuid),
  public.admin_articles_autre(),
  public.ouvrir_achat(uuid, integer),
  public.creer_groupe(text),
  public.rejoindre_groupe(text),
  public.quitter_groupe(uuid)
to authenticated;

-- Fonctions de triggers : jamais appelées directement.
revoke execute on function
  public.handle_new_user(),
  public.valider_operation(),
  public.valider_option_random(),
  public.valider_lien(),
  public.verifier_quantite_vente()
from authenticated;

-- Profil : un utilisateur ne peut modifier que son pseudo, sa confidentialité et l'option Random
-- (jamais is_admin). Création par trigger, suppression par cascade.
revoke insert, update, delete on public.profil from authenticated;
grant update (pseudo, masquer_investissement, random_actif) on public.profil to authenticated;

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

-- Sources : les communes pour tous ; une source ajoutée par un utilisateur n'est visible que par lui, même pour un admin.
create policy source_select on public.source for select to authenticated
  using (created_by is null or created_by = (select auth.uid()));
create policy source_admin on public.source for all to authenticated
  using (created_by is null and (select public.is_admin())) with check (created_by is null and (select public.is_admin()));

create policy gradation_select on public.gradation for select to authenticated using (true);
create policy gradation_admin on public.gradation for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Source ajoutée par l'utilisateur, pour lui seul. Renvoie celle qui existe déjà si le nom est connu. Ses anciennes
-- sources jamais utilisées (faute de frappe) sont retirées au passage.
create function public.creer_source(p_libelle text)
returns table (id_source uuid, libelle text) language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_nom  text := trim(regexp_replace(p_libelle, '\s+', ' ', 'g'));
begin
  if v_user is null then
    raise exception 'Connexion requise';
  end if;
  if lower(v_nom) = 'booster ouvert' then
    raise exception 'Cette source est réservée aux cartes de booster';
  end if;
  return query
    select s.id_source, s.libelle from public.source s
    where lower(s.libelle) = lower(v_nom) and (s.created_by is null or s.created_by = v_user)
    order by s.created_by nulls first limit 1;
  if found then
    return;
  end if;
  delete from public.source s
  where s.created_by = v_user and not exists (select 1 from public.operation o where o.id_source = s.id_source);
  return query
    insert into public.source as s (libelle, created_by) values (v_nom, v_user) returning s.id_source, s.libelle;
end;
$$;
revoke execute on function public.creer_source(text) from public, anon, authenticated;
grant execute on function public.creer_source(text) to authenticated;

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
-- 12. Photos des utilisateurs (Supabase Storage)
--     Bucket privé : chaque utilisateur lit et écrit seulement son dossier (<id_user>/...).
--     L'app affiche les photos par des liens signés temporaires.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2097152, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

create policy photos_perso_select on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy photos_perso_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy photos_perso_update on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy photos_perso_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- =====================================================================
-- 13. Widget iPhone
--     Un jeton par utilisateur, en lecture seule : il ne donne accès qu'aux totaux de
--     widget_stats (jamais aux opérations). Seule son empreinte est enregistrée : le jeton
--     n'est visible qu'à sa création. En créer un nouveau remplace (et révoque) l'ancien.
-- =====================================================================
create table public.jeton_widget (
  id_user    uuid primary key references public.profil (id_user) on delete cascade,
  empreinte  text not null unique,
  created_at timestamptz not null default now()
);

alter table public.jeton_widget enable row level security;
-- L'utilisateur voit seulement si et quand son jeton a été créé ; écriture uniquement par les fonctions.
revoke all on public.jeton_widget from public, anon, authenticated;
grant select (id_user, created_at) on public.jeton_widget to authenticated;
create policy jeton_widget_select on public.jeton_widget for select to authenticated
  using (id_user = (select auth.uid()));

create function public.creer_jeton_widget()
returns text language plpgsql security definer set search_path = ''
as $$
declare
  v_jeton text := 'psw_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if auth.uid() is null then
    raise exception 'Connexion requise';
  end if;
  insert into public.jeton_widget (id_user, empreinte)
  values (auth.uid(), encode(sha256(convert_to(v_jeton, 'UTF8')), 'hex'))
  on conflict (id_user) do update set empreinte = excluded.empreinte, created_at = now();
  return v_jeton;
end;
$$;

create function public.supprimer_jeton_widget()
returns void language sql security definer set search_path = ''
as $$
  delete from public.jeton_widget where id_user = (select auth.uid());
$$;

-- Totaux des 12 derniers mois (heure de Paris) du propriétaire du jeton ; null si le jeton est inconnu.
-- Mêmes règles que le dashboard (src/lib/stats.ts) : bénéfice de tous les flux, et pour chaque flux
-- ce qui n'est pas vendu au prix d'achat (ouvert + restant).
create function public.widget_stats(p_jeton text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_user  uuid;
  v_jour  date := (now() at time zone 'Europe/Paris')::date;
  v_stats jsonb;
begin
  select id_user into v_user
  from public.jeton_widget
  where empreinte = encode(sha256(convert_to(p_jeton, 'UTF8')), 'hex');
  if v_user is null then
    return null;
  end if;

  select jsonb_build_object(
    'annee', extract(year from v_jour),
    'benefice', coalesce(sum(o.quantite * o.prix_unitaire - coalesce(cout.total, 0)) filter (where o.type_operation = 'vente'), 0),
    'non_vendu', jsonb_build_object(
      'tout', coalesce(sum(nv.total), 0),
      'scalp', coalesce(sum(nv.total) filter (where o.flux = 'scalp'), 0),
      'collection', coalesce(sum(nv.total) filter (where o.flux = 'collection'), 0),
      'random', coalesce(sum(nv.total) filter (where o.flux = 'random'), 0)
    )
  ) into v_stats
  from public.operation o
  -- Vente : coût d'achat réel des articles liés.
  left join lateral (
    select sum(l.quantite * a.prix_unitaire) as total
    from public.lier l
    join public.operation a on a.id_operation = l.id_operation_achat
    where l.id_operation_vente = o.id_operation
  ) cout on o.type_operation = 'vente'
  -- Achat : tout ce qui n'est pas vendu (ouvert + restant).
  left join lateral (
    select (o.quantite - coalesce(sum(l.quantite), 0)) * o.prix_unitaire as total
    from public.lier l
    where l.id_operation_achat = o.id_operation
  ) nv on o.type_operation = 'achat'
  where o.id_user = v_user
    and o.date_operation between (v_jour - interval '1 year')::date + 1 and v_jour;

  -- Bénéfice depuis le début, tous flux : il donne le niveau affiché sur le widget.
  return v_stats || jsonb_build_object('benefice_total', (
    select coalesce(sum(o.quantite * o.prix_unitaire - coalesce(cout.total, 0)), 0)
    from public.operation o
    left join lateral (
      select sum(l.quantite * a.prix_unitaire) as total
      from public.lier l
      join public.operation a on a.id_operation = l.id_operation_achat
      where l.id_operation_vente = o.id_operation
    ) cout on true
    where o.id_user = v_user
      and o.type_operation = 'vente'
      and o.date_operation <= (now() at time zone 'Europe/Paris')::date
  ));
end;
$$;

revoke execute on function
  public.creer_jeton_widget(), public.supprimer_jeton_widget(), public.widget_stats(text)
from public, anon, authenticated;
grant execute on function public.creer_jeton_widget(), public.supprimer_jeton_widget() to authenticated;
-- Appelée par /api/widget sans session : c'est le jeton qui identifie l'utilisateur.
grant execute on function public.widget_stats(text) to anon;

-- =====================================================================
-- 14. Prix du marché
--     Une cote par article (jamais par utilisateur) et par langue, relevée chaque jour par /api/cotes :
--     Valo.Data pour les articles français, TCGdex pour les tendances toutes langues.
--     L'utilisateur ne fait que lire ; seules les fonctions à jeton écrivent.
-- =====================================================================
create table public.cote (
  -- Empreinte de l'article, voir cle_cote().
  cle              text primary key,
  -- L'article chez Valo.Data (« 1531229 », ou « sealed:24379 » pour un scellé) et chez TCGdex.
  id_valo          text,
  id_tcgdex        text,
  -- Nom de l'article trouvé, pour pouvoir vérifier.
  nom_trouve       text,
  -- Prix retenu, voir prix_retenu().
  prix             numeric(10, 2) check (prix >= 0),
  -- Annonce Cardmarket la moins chère, en français.
  prix_fr          numeric(10, 2) check (prix_fr >= 0),
  prix_fr_date     date,
  -- Tendance Cardmarket, toutes langues mélangées.
  tendance         numeric(10, 2) check (tendance >= 0),
  tendance_date    date,
  -- Prix médian des ventes eBay en français.
  ebay_fr          numeric(10, 2) check (ebay_fr >= 0),
  ebay_fr_date     date,
  ebay_fr_ventes   integer,
  -- Dernière recherche de l'article chez Valo.Data, et derniers relevés de prix.
  valo_cherche_le  timestamptz,
  valo_releve_le   timestamptz,
  tcgdex_releve_le timestamptz
);

-- Prix retenu, seulement les jours où il change.
create table public.cote_historique (
  cle  text not null references public.cote (cle) on delete cascade,
  jour date not null,
  prix numeric(10, 2) not null check (prix >= 0),
  primary key (cle, jour)
);

-- Carte gradée, ou article sans prix en ligne : valeur estimée à la main par son propriétaire (une par jour au plus).
create table public.estimation (
  id_operation uuid not null references public.operation (id_operation) on delete cascade,
  jour         date not null default (now() at time zone 'Europe/Paris')::date,
  valeur       numeric(10, 2) not null check (valeur >= 0),
  primary key (id_operation, jour)
);

-- Jeton de la mise à jour des prix (une seule ligne) : seule son empreinte est gardée.
create table public.jeton_cotes (
  unique_ligne boolean primary key default true check (unique_ligne),
  empreinte    text not null,
  created_at   timestamptz not null default now()
);

alter table public.cote            enable row level security;
alter table public.cote_historique enable row level security;
alter table public.estimation      enable row level security;
alter table public.jeton_cotes     enable row level security;

revoke all on public.cote, public.cote_historique, public.estimation, public.jeton_cotes from public, anon, authenticated;
grant select on public.cote, public.cote_historique to authenticated;
grant select, insert, update, delete on public.estimation to authenticated;

create policy cote_select on public.cote for select to authenticated using (true);
create policy cote_historique_select on public.cote_historique for select to authenticated using (true);
-- Seulement sur ses propres achats.
create policy estimation_all on public.estimation for all to authenticated
  using (exists (
    select 1 from public.operation o
    where o.id_operation = estimation.id_operation and o.id_user = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.operation o
    where o.id_operation = estimation.id_operation and o.id_user = (select auth.uid())
      and o.type_operation = 'achat'
  ));

-- Prix visé : à combien l'utilisateur veut vendre un article (à l'unité). Privé.
create table public.prix_vise (
  id_operation uuid primary key references public.operation (id_operation) on delete cascade,
  valeur       numeric(10, 2) not null check (valeur > 0)
);

alter table public.prix_vise enable row level security;
revoke all on public.prix_vise from public, anon, authenticated;
grant select, insert, update, delete on public.prix_vise to authenticated;

-- Seulement sur ses propres achats.
create policy prix_vise_all on public.prix_vise for all to authenticated
  using (exists (
    select 1 from public.operation o
    where o.id_operation = prix_vise.id_operation and o.id_user = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.operation o
    where o.id_operation = prix_vise.id_operation and o.id_user = (select auth.uid())
      and o.type_operation = 'achat'
  ));

-- Abonnements payés pour avoir accès aux achats (ex. un Discord), au mois. Privés : ni les amis ni les admins ne les
-- voient. Ils ne comptent que dans la ligne « Abonnements » du dashboard, jamais dans le duel ni dans le widget.
create table public.abonnement (
  id_abonnement uuid primary key default gen_random_uuid(),
  id_user       uuid not null default auth.uid() references public.profil (id_user) on delete cascade,
  nom           text not null check (char_length(trim(nom)) between 1 and 60),
  prix_mois     numeric(8, 2) not null check (prix_mois > 0),
  -- Premier paiement ; les suivants tombent le même jour de chaque mois, jusqu'à date_fin comprise.
  date_debut    date not null,
  date_fin      date check (date_fin >= date_debut)
);
create index abonnement_user on public.abonnement (id_user);

alter table public.abonnement enable row level security;
revoke all on public.abonnement from public, anon, authenticated;
grant select, delete on public.abonnement to authenticated;
grant insert (nom, prix_mois, date_debut, date_fin), update (nom, prix_mois, date_debut, date_fin)
  on public.abonnement to authenticated;
create policy abonnement_all on public.abonnement for all to authenticated
  using (id_user = (select auth.uid())) with check (id_user = (select auth.uid()));

-- Empreinte d'un article : deux achats du même article, dans la même langue, ont la même.
-- null = pas de prix automatique (carte gradée, Autre, Random, scellé ou booster non français, carte sans extension).
create function public.cle_cote(
  p_type text, p_id_produit uuid, p_nom_libre text, p_id_serie uuid,
  p_langue public.langue_article, p_id_gradation uuid, p_image_url text
)
returns text language sql immutable set search_path = ''
as $$
  select case
    when p_type in ('Scellé', 'Booster') and p_langue = 'fr' then md5('produit|' || p_id_produit::text)
    when p_type = 'Carte' and p_id_gradation is null and p_id_serie is not null and p_nom_libre is not null then
      md5(concat_ws('|', 'carte', p_id_serie::text, p_langue, lower(trim(p_nom_libre)), coalesce(p_image_url, '')))
  end;
$$;

-- Prix de mes articles en stock : la cote, ou ma dernière estimation pour une carte gradée ou un article sans cote.
create function public.mes_cotes()
returns table (
  id_operation uuid, prix numeric, prix_fr numeric, prix_fr_date date, tendance numeric, tendance_date date,
  ebay_fr numeric, ebay_fr_date date, ebay_fr_ventes integer, estimation numeric, estimation_date date
)
language sql stable security invoker set search_path = ''
as $$
  select o.id_operation, c.prix, c.prix_fr, c.prix_fr_date, c.tendance, c.tendance_date,
         c.ebay_fr, c.ebay_fr_date, c.ebay_fr_ventes, e.valeur, e.jour
  from public.operation_detail o
  left join public.cote c on c.cle = public.cle_cote(
    o.type_libelle, o.id_produit, o.nom_libre, o.id_serie, o.langue, o.id_gradation, o.image_url)
  left join lateral (
    select x.valeur, x.jour from public.estimation x
    where x.id_operation = o.id_operation order by x.jour desc limit 1
  ) e on o.id_gradation is not null or c.prix is null
  where o.id_user = (select auth.uid())
    and o.type_operation = 'achat' and o.quantite_restante > 0
    and (c.prix is not null or c.tendance is not null or c.ebay_fr is not null or e.valeur is not null)
  order by o.id_operation;
$$;

-- Valeur de ma collection, un point par jour où elle change : chaque article en stock ce jour-là, au dernier prix
-- connu (cote ou estimation), sinon à son prix d'achat. achat = les mêmes articles à leur prix d'achat.
-- Carte de booster : elle ne compte jamais dans achat (sauf sa gradation). Sa part des articles ouverts est à part, dans
-- ouvert : gain réel = valeur - achat - ouvert. Avant le premier relevé de prix, elle vaut ce qu'elle a coûté (part
-- comprise), comme un article acheté ; ensuite, en attendant son prix, elle prend déjà le premier trouvé (pas de faux
-- pic). Si aucun prix n'a jamais été trouvé, elle ne vaut rien de plus que sa gradation.
-- Les articles ouverts ne comptent pas (leur date d'ouverture n'est pas enregistrée).
create function public.valeur_collection()
returns table (jour date, valeur numeric, achat numeric, avec_prix boolean, ouvert numeric)
language sql stable security invoker set search_path = ''
as $$
  with lots as (
    select o.id_operation as id, o.date_operation, o.quantite - o.quantite_ouverte as quantite, o.prix_unitaire,
           coalesce(o.booster_total / o.booster_cartes, 0) as part_ouverte, o.id_gradation,
           public.cle_cote(o.type_libelle, o.id_produit, o.nom_libre, o.id_serie, o.langue, o.id_gradation, o.image_url) as cle
    from public.operation_detail o
    where o.id_user = (select auth.uid())
      and o.type_operation = 'achat' and o.flux = 'collection' and o.quantite > o.quantite_ouverte
  ),
  evenements as (
    select id, date_operation as jour, quantite, null::numeric as prix from lots
    union all
    select l.id, v.date_operation, -li.quantite, null
    from lots l
    join public.lier li on li.id_operation_achat = l.id
    join public.operation v on v.id_operation = li.id_operation_vente
    union all
    select l.id, h.jour, 0, h.prix from lots l join public.cote_historique h on h.cle = l.cle
    union all
    select l.id, e.jour, 0, e.valeur
    from lots l join public.estimation e on e.id_operation = l.id
    -- Une estimation ne compte plus dès qu'un prix est trouvé en ligne.
    where l.id_gradation is not null
       or not exists (select 1 from public.cote_historique h where h.cle = l.cle and h.jour <= e.jour)
  ),
  premiers as (
    select distinct on (id) id, jour, prix from evenements where prix is not null order by id, jour
  ),
  -- Carte de booster dont le prix arrive après le premier relevé : il compte dès ce relevé.
  avances as (
    select x.id, x.debut, 0, x.prix
    from (
      select p.id, p.jour, p.prix, greatest(l.date_operation, (select min(jour) from premiers)) as debut
      from premiers p join lots l on l.id = p.id
      where l.part_ouverte > 0 and l.id_gradation is null
    ) x
    where x.jour > x.debut
  ),
  -- Un seul évènement par lot et par jour.
  jours as (
    select id, jour, sum(quantite) as quantite, max(prix) as prix
    from (select * from evenements union all select * from avances) e
    group by id, jour
  ),
  suivi as (
    select id, jour, prix is not null as nouveau_prix, prix,
           sum(quantite) over (partition by id order by jour) as en_stock,
           count(prix) over (partition by id order by jour) as rang
    from jours
  ),
  valeurs as (
    select s.jour, s.nouveau_prix and s.en_stock > 0 as nouveau_prix, s.id,
           s.en_stock * coalesce(
             max(s.prix) over (partition by s.id, s.rang),
             l.prix_unitaire + case when p.id is null then 0 else l.part_ouverte end
           ) as valeur,
           s.en_stock * l.prix_unitaire as achat,
           s.en_stock * l.part_ouverte as ouvert
    from suivi s join lots l on l.id = s.id left join premiers p on p.id = s.id
  ),
  ecarts as (
    select v.jour, v.nouveau_prix,
           v.valeur - lag(v.valeur, 1, 0::numeric) over (partition by v.id order by v.jour) as valeur,
           v.achat - lag(v.achat, 1, 0::numeric) over (partition by v.id order by v.jour) as achat,
           v.ouvert - lag(v.ouvert, 1, 0::numeric) over (partition by v.id order by v.jour) as ouvert
    from valeurs v
  ),
  par_jour as (
    select e.jour, sum(e.valeur) as valeur, sum(e.achat) as achat, sum(e.ouvert) as ouvert, bool_or(e.nouveau_prix) as nouveau_prix
    from ecarts e group by e.jour
  )
  select p.jour,
         round(sum(p.valeur) over (order by p.jour), 2),
         round(sum(p.achat) over (order by p.jour), 2),
         bool_or(p.nouveau_prix) over (order by p.jour),
         round(sum(p.ouvert) over (order by p.jour), 2)
  from par_jour p
  order by p.jour;
$$;

-- Jeton de la mise à jour : créé par un admin, visible une seule fois, remplace l'ancien.
create function public.creer_jeton_cotes()
returns text language plpgsql security definer set search_path = ''
as $$
declare
  v_jeton text := 'psc_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not public.is_admin() then
    raise exception 'Réservé aux administrateurs';
  end if;
  insert into public.jeton_cotes (empreinte)
  values (encode(sha256(convert_to(v_jeton, 'UTF8')), 'hex'))
  on conflict (unique_ligne) do update set empreinte = excluded.empreinte, created_at = now();
  return v_jeton;
end;
$$;

create function public.verifier_jeton_cotes(p_jeton text)
returns void language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.jeton_cotes where empreinte = encode(sha256(convert_to(p_jeton, 'UTF8')), 'hex')
  ) then
    raise exception 'Jeton invalide' using errcode = '28000';
  end if;
end;
$$;

-- Articles en stock chez au moins un utilisateur, sans dire chez qui.
create function public.articles_a_coter(p_jeton text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.verifier_jeton_cotes(p_jeton);
  return (
    with articles as (
      select public.cle_cote(o.type_libelle, o.id_produit, o.nom_libre, o.id_serie, o.langue, o.id_gradation, o.image_url) as cle,
             o.type_libelle, o.sous_type_libelle, o.produit_nom, o.nom_libre, o.langue, o.image_url, o.id_serie,
             o.prix_unitaire, o.afficher_collection
      from public.operation_detail o
      where o.type_operation = 'achat' and o.quantite_restante > 0
    ),
    uniques as (
      select a.cle, min(a.type_libelle) as type, min(a.sous_type_libelle) as sous_type, min(a.produit_nom) as produit,
             min(a.nom_libre) as nom, min(a.langue) as langue, min(a.image_url) as image,
             (array_agg(a.id_serie))[1] as id_serie, max(a.prix_unitaire) as prix_achat, bool_or(a.afficher_collection) as affiche
      from articles a where a.cle is not null group by a.cle
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'cle', u.cle, 'type', u.type, 'sous_type', u.sous_type, 'produit', u.produit, 'nom', u.nom, 'langue', u.langue,
      'image', u.image, 'prix_achat', u.prix_achat, 'affiche', u.affiche,
      'serie', case when s.id_serie is not null then jsonb_build_object(
        'id_serie', s.id_serie, 'nom', s.nom, 'code', s.code, 'japonaise', s.japonaise, 'valo_id', s.valo_id,
        'tcgdex_id', s.tcgdex_id, 'tcgdex_complement', s.tcgdex_complement,
        'tcgplayer_group_id', s.tcgplayer_group_id, 'tcgplayer_complement', s.tcgplayer_complement) end,
      'id_valo', c.id_valo, 'id_tcgdex', c.id_tcgdex, 'tendance', c.tendance, 'valo_cherche_le', c.valo_cherche_le,
      'valo_releve_le', c.valo_releve_le, 'tcgdex_releve_le', c.tcgdex_releve_le)), '[]'::jsonb)
    from uniques u
    left join public.serie s on s.id_serie = u.id_serie
    left join public.cote c on c.cle = u.cle
  );
end;
$$;

-- Prix retenu pour un article. L'annonce française d'abord ; la tendance toutes langues la remplace :
--   quand il n'y a pas d'annonce française, ou qu'elle n'est plus relue depuis une semaine (limite de Valo.Data) ;
--   pour une carte dont la tendance est sous 1 €, qui n'est pas cherchée chez Valo.Data (même seuil dans releve.service.ts).
-- La tendance d'un scellé vient de Valo.Data comme son annonce : elle ne la remplace que si l'annonce manque.
create function public.prix_retenu(p_prix_fr numeric, p_tendance numeric, p_valo_le timestamptz, p_tcgdex_le timestamptz)
returns numeric language sql stable set search_path = ''
as $$
  select case
    when p_prix_fr is not null
      and (p_tendance is null or p_tcgdex_le is null or (p_tendance >= 1 and p_valo_le > p_tcgdex_le - interval '7 days'))
    then p_prix_fr
    else p_tendance
  end;
$$;
revoke execute on function public.prix_retenu(numeric, numeric, timestamptz, timestamptz) from public, anon, authenticated;

-- p_cotes : tableau de cotes. Une valeur absente garde l'ancienne : un service en panne n'efface jamais un prix.
create function public.enregistrer_cotes(p_jeton text, p_cotes jsonb)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_jour date := (now() at time zone 'Europe/Paris')::date;
  v_nb   integer;
begin
  perform public.verifier_jeton_cotes(p_jeton);

  insert into public.cote as c
  select n.* from jsonb_populate_recordset(null::public.cote, p_cotes) n
  where n.cle is not null
  on conflict (cle) do update set
    id_valo          = coalesce(excluded.id_valo, c.id_valo),
    id_tcgdex        = coalesce(excluded.id_tcgdex, c.id_tcgdex),
    nom_trouve       = coalesce(excluded.nom_trouve, c.nom_trouve),
    prix_fr          = coalesce(excluded.prix_fr, c.prix_fr),
    prix_fr_date     = coalesce(excluded.prix_fr_date, c.prix_fr_date),
    tendance         = coalesce(excluded.tendance, c.tendance),
    tendance_date    = coalesce(excluded.tendance_date, c.tendance_date),
    ebay_fr          = coalesce(excluded.ebay_fr, c.ebay_fr),
    ebay_fr_date     = coalesce(excluded.ebay_fr_date, c.ebay_fr_date),
    ebay_fr_ventes   = coalesce(excluded.ebay_fr_ventes, c.ebay_fr_ventes),
    valo_cherche_le  = coalesce(excluded.valo_cherche_le, c.valo_cherche_le),
    valo_releve_le   = coalesce(excluded.valo_releve_le, c.valo_releve_le),
    tcgdex_releve_le = coalesce(excluded.tcgdex_releve_le, c.tcgdex_releve_le);
  get diagnostics v_nb = row_count;

  update public.cote c
  set prix = coalesce(public.prix_retenu(c.prix_fr, c.tendance, c.valo_releve_le, c.tcgdex_releve_le), c.prix)
  where c.cle in (select x ->> 'cle' from jsonb_array_elements(p_cotes) x);

  insert into public.cote_historique as h (cle, jour, prix)
  select c.cle, v_jour, c.prix
  from public.cote c
  where c.cle in (select x ->> 'cle' from jsonb_array_elements(p_cotes) x)
    and c.prix is not null
    and c.prix is distinct from (
      select d.prix from public.cote_historique d where d.cle = c.cle order by d.jour desc limit 1)
  on conflict (cle, jour) do update set prix = excluded.prix;

  return v_nb;
end;
$$;

-- État de la mise à jour, pour la page Admin.
create function public.etat_cotes()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Réservé aux administrateurs';
  end if;
  return jsonb_build_object(
    'jeton_cree_le', (select created_at from public.jeton_cotes),
    'dernier_releve', (select greatest(max(valo_releve_le), max(tcgdex_releve_le)) from public.cote),
    'avec_prix', (select count(*) from public.cote where prix is not null),
    'suivis', (select count(*) from public.cote));
end;
$$;

revoke execute on function
  public.cle_cote(text, uuid, text, uuid, public.langue_article, uuid, text),
  public.mes_cotes(), public.valeur_collection(), public.creer_jeton_cotes(), public.verifier_jeton_cotes(text),
  public.articles_a_coter(text), public.enregistrer_cotes(text, jsonb), public.etat_cotes()
from public, anon, authenticated;
grant execute on function
  public.cle_cote(text, uuid, text, uuid, public.langue_article, uuid, text),
  public.mes_cotes(), public.valeur_collection(), public.creer_jeton_cotes(), public.etat_cotes()
to authenticated;
-- Appelées par /api/cotes sans session : c'est le jeton qui autorise.
grant execute on function public.articles_a_coter(text), public.enregistrer_cotes(text, jsonb) to anon;

-- =====================================================================
-- 15. Notifications des prix visés
--     Chaque téléphone ou navigateur qui a accepté les notifications est un appareil. Tables fermées : tout passe
--     par les fonctions ci-dessous. L'envoi se fait après le relevé des prix (/api/cotes), avec le même jeton.
-- =====================================================================
-- Date de la notification déjà envoyée pour ce prix visé : une seule par prix.
alter table public.prix_vise add column prevenu_le timestamptz;

create function public.prix_vise_change()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.prevenu_le := null;
  return new;
end;
$$;
create trigger prix_vise_change before update on public.prix_vise
  for each row when (new.valeur is distinct from old.valeur) execute function public.prix_vise_change();

create table public.appareil (
  -- Adresse donnée par le navigateur : seulement les services de notification connus, car le serveur y écrit.
  endpoint   text primary key check (length(endpoint) <= 1000 and endpoint ~
    '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'),
  p256dh     text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth       text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'),
  id_user    uuid not null references public.profil (id_user) on delete cascade,
  created_at timestamptz not null default now()
);
create index appareil_id_user on public.appareil (id_user);

-- Clés qui signent les notifications (une seule ligne), créées par le serveur à la première activation.
create table public.cles_notifications (
  unique_ligne boolean primary key default true check (unique_ligne),
  publique     text not null,
  privee       text not null
);

alter table public.appareil           enable row level security;
alter table public.cles_notifications enable row level security;
revoke all on public.appareil, public.cles_notifications from public, anon, authenticated;

-- Un appareil appartient au dernier compte connecté dessus. 10 appareils par compte au plus.
create function public.enregistrer_appareil(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Connexion requise' using errcode = '42501';
  end if;
  insert into public.appareil (endpoint, p256dh, auth, id_user) values (p_endpoint, p_p256dh, p_auth, v_user)
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh, auth = excluded.auth, id_user = excluded.id_user, created_at = now();
  delete from public.appareil where endpoint in (
    select a.endpoint from public.appareil a where a.id_user = v_user order by a.created_at desc, a.endpoint offset 10);
end;
$$;

create function public.retirer_appareil(p_endpoint text)
returns void language sql security definer set search_path = ''
as $$
  delete from public.appareil where endpoint = p_endpoint and id_user = (select auth.uid());
$$;

-- Clés actuelles (null : pas encore créées). Des clés proposées ne remplacent jamais celles en place.
create function public.cles_notifications(p_jeton text, p_publique text default null, p_privee text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  perform public.verifier_jeton_cotes(p_jeton);
  if p_publique is not null and p_privee is not null then
    insert into public.cles_notifications (publique, privee) values (p_publique, p_privee) on conflict do nothing;
  end if;
  return (select jsonb_build_object('publique', c.publique, 'privee', c.privee) from public.cles_notifications c);
end;
$$;

-- Prix visés atteints et pas encore annoncés, par personne ayant au moins un appareil. Mêmes regroupements que la page
-- Stock (src/lib/stock.ts). Pas les cartes gradées : leur valeur est écrite à la main par la personne elle-même.
create function public.prix_atteints(p_jeton text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.verifier_jeton_cotes(p_jeton);
  return (
    with lignes as (
      select o.id_user, min(coalesce(o.nom_libre, o.produit_nom)) as nom, max(v.valeur) as vise,
             round(sum(c.prix * o.quantite_restante) / sum(o.quantite_restante) filter (where c.prix is not null), 2) as marche,
             array_agg(o.id_operation) filter (where v.valeur is not null) as ids,
             bool_or(v.prevenu_le is not null) as prevenu
      from public.operation_detail o
      left join public.prix_vise v on v.id_operation = o.id_operation
      left join public.cote c on c.cle = public.cle_cote(
        o.type_libelle, o.id_produit, o.nom_libre, o.id_serie, o.langue, o.id_gradation, o.image_url)
      where o.type_operation = 'achat' and o.quantite_restante > 0 and o.id_gradation is null
        and exists (select 1 from public.appareil a where a.id_user = o.id_user)
      group by o.id_user, o.flux, o.id_produit, lower(coalesce(o.nom_libre, '')), o.id_serie, o.langue
    ),
    atteintes as (select * from lignes l where l.vise is not null and l.marche >= l.vise and not l.prevenu),
    personnes as (
      select t.id_user,
             jsonb_agg(jsonb_build_object('nom', t.nom, 'vise', t.vise, 'marche', t.marche, 'ids', t.ids) order by t.marche desc) as articles
      from atteintes t group by t.id_user
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'articles', p.articles,
      'appareils', (select jsonb_agg(jsonb_build_object('endpoint', a.endpoint, 'p256dh', a.p256dh, 'auth', a.auth))
                    from public.appareil a where a.id_user = p.id_user))), '[]'::jsonb)
    from personnes p
  );
end;
$$;

-- Après l'envoi : prix annoncés, et appareils qui n'existent plus (raccourci supprimé, notifications coupées).
create function public.notifications_envoyees(p_jeton text, p_ids uuid[], p_perimes text[])
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform public.verifier_jeton_cotes(p_jeton);
  update public.prix_vise set prevenu_le = now() where id_operation = any (p_ids);
  delete from public.appareil where endpoint = any (p_perimes);
end;
$$;

revoke execute on function
  public.prix_vise_change(), public.enregistrer_appareil(text, text, text), public.retirer_appareil(text),
  public.cles_notifications(text, text, text), public.prix_atteints(text),
  public.notifications_envoyees(text, uuid[], text[])
from public, anon, authenticated;
grant execute on function public.enregistrer_appareil(text, text, text), public.retirer_appareil(text) to authenticated;
-- Appelées par le serveur sans session : c'est le jeton qui autorise.
grant execute on function
  public.cles_notifications(text, text, text), public.prix_atteints(text),
  public.notifications_envoyees(text, uuid[], text[])
to anon;

-- =====================================================================
-- 16. Scan d'une carte par IA
--     210 scans par jour, partagés par toute l'application comme le quota gratuit des IA (environ 230). Table fermée :
--     tout passe par les fonctions ci-dessous. Une seule ligne par personne, rien sur les photos ni sur les cartes.
-- =====================================================================
create table public.scan_du_jour (
  id_user uuid primary key references public.profil (id_user) on delete cascade,
  jour    date not null,
  nombre  integer not null check (nombre between 1 and 210)
);
alter table public.scan_du_jour enable row level security;
revoke all on public.scan_du_jour from public, anon, authenticated;

create function public.scans_restants()
returns integer language sql stable security definer set search_path = ''
as $$
  select 210 - coalesce(sum(s.nombre), 0)::integer from public.scan_du_jour s
  where s.jour = (now() at time zone 'Europe/Paris')::date;
$$;

-- Compte un scan, et renvoie le nombre de scans qui restent aujourd'hui pour tous.
create function public.utiliser_scan()
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_user     uuid := auth.uid();
  v_jour     date := (now() at time zone 'Europe/Paris')::date;
  v_restants integer;
begin
  if v_user is null then
    raise exception 'Connexion requise' using errcode = '42501';
  end if;
  -- Un scan à la fois : deux personnes ne peuvent pas prendre le dernier ensemble.
  perform pg_advisory_xact_lock(hashtext('scan_du_jour'));
  v_restants := public.scans_restants();
  if v_restants <= 0 then
    raise exception 'Les 210 scans du jour sont utilisés. Reviens demain, ou ajoute la carte à la main.';
  end if;
  insert into public.scan_du_jour as s (id_user, jour, nombre) values (v_user, v_jour, 1)
  on conflict (id_user) do update
    set nombre = case when s.jour = v_jour then s.nombre + 1 else 1 end, jour = v_jour;
  return v_restants - 1;
end;
$$;

revoke execute on function public.scans_restants(), public.utiliser_scan() from public, anon, authenticated;
grant execute on function public.scans_restants(), public.utiliser_scan() to authenticated;

-- =====================================================================
-- 17. Amis
--     On envoie une demande, l'autre l'accepte. Table fermée : tout passe par les fonctions ci-dessous. Des autres
--     utilisateurs, on ne voit que le pseudo ; de ses amis, aussi les statistiques du duel.
-- =====================================================================
create table public.amitie (
  id_demandeur    uuid not null references public.profil (id_user) on delete cascade,
  id_destinataire uuid not null references public.profil (id_user) on delete cascade,
  acceptee        boolean not null default false,
  created_at      timestamptz not null default now(),
  primary key (id_demandeur, id_destinataire),
  check (id_demandeur <> id_destinataire)
);
-- Une seule ligne entre deux personnes, peu importe qui a demandé.
create unique index amitie_paire_unique on public.amitie
  (least(id_demandeur, id_destinataire), greatest(id_demandeur, id_destinataire));
create index amitie_destinataire_idx on public.amitie (id_destinataire);

alter table public.amitie enable row level security;
revoke all on public.amitie from public, anon, authenticated;

-- Ce qu'un ami voit d'une personne, et rien d'autre. Mêmes règles que le dashboard (src/lib/stats.ts), tous flux
-- confondus : bénéfice, marge (bénéfice / coût des articles vendus), nombre d'articles vendus, vente au plus gros gain ;
-- et la valeur de sa collection aujourd'hui (le dernier point de valeur_collection()). Interne : jamais appelée par l'app.
create function public.statistiques_duel(p_id_user uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  with jour as (select (now() at time zone 'Europe/Paris')::date as j),
  periodes as (
    select 'mois' as cle, date_trunc('month', j)::date as debut, (date_trunc('month', j) + interval '1 month - 1 day')::date as fin from jour
    union all
    -- Les 12 derniers mois, comme le dashboard.
    select 'annee', (j - interval '1 year')::date + 1, j from jour
    union all
    select 'tout', '-infinity', j from jour
  ),
  ventes as (
    select o.id_operation, o.date_operation, o.quantite, coalesce(o.nom_libre, p.nom) as nom,
           coalesce(c.total, 0) as cout, o.quantite * o.prix_unitaire - coalesce(c.total, 0) as gain
    from public.operation o
    join public.produit p on p.id_produit = o.id_produit
    left join lateral (
      select sum(l.quantite * a.prix_unitaire) as total
      from public.lier l
      join public.operation a on a.id_operation = l.id_operation_achat
      where l.id_operation_vente = o.id_operation
    ) c on true
    where o.id_user = p_id_user and o.type_operation = 'vente'
  )
  select jsonb_build_object(
    'pseudo', (select pseudo from public.profil where id_user = p_id_user),
    'collection', (
      select coalesce(round(sum(o.quantite_restante * coalesce(d.prix, o.prix_unitaire)), 2), 0)
      from public.operation_detail o
      cross join lateral (select public.cle_cote(
        o.type_libelle, o.id_produit, o.nom_libre, o.id_serie, o.langue, o.id_gradation, o.image_url) as cle) k
      -- Dernier prix connu : la cote, ou l'estimation d'une carte gradée ou d'un article encore sans cote ce jour-là.
      left join lateral (
        select x.prix from (
          select h.jour, h.prix from public.cote_historique h where h.cle = k.cle
          union all
          select e.jour, e.valeur from public.estimation e
          where e.id_operation = o.id_operation
            and (o.id_gradation is not null
                 or not exists (select 1 from public.cote_historique h where h.cle = k.cle and h.jour <= e.jour))
        ) x order by x.jour desc, x.prix desc limit 1
      ) d on true
      where o.id_user = p_id_user and o.type_operation = 'achat' and o.flux = 'collection' and o.quantite_restante > 0
    ),
    'periodes', (
      select jsonb_object_agg(p.cle, (
        select jsonb_build_object(
          'benefice', coalesce(round(sum(v.gain), 2), 0),
          'marge', round(sum(v.gain) / nullif(sum(v.cout), 0), 4),
          'vendus', coalesce(sum(v.quantite), 0),
          'meilleure', (array_agg(jsonb_build_object('nom', v.nom, 'gain', round(v.gain, 2))
                                  order by v.gain desc, v.date_operation, v.id_operation))[1])
        from ventes v where v.date_operation between p.debut and p.fin))
      from periodes p
    )
  );
$$;

-- Tous les autres utilisateurs, et où on en est avec chacun : ami, recue (il m'a demandé), envoyee (j'ai demandé), aucun.
-- benefice : seulement celui des amis, depuis le début, pour leur niveau.
create function public.mes_amis()
returns table (id_user uuid, pseudo text, etat text, benefice numeric)
language sql stable security definer set search_path = ''
as $$
  select p.id_user, p.pseudo,
         case when a.acceptee then 'ami'
              when a.id_demandeur = p.id_user then 'recue'
              when a.id_destinataire = p.id_user then 'envoyee'
              else 'aucun' end,
         case when a.acceptee then (public.statistiques_duel(p.id_user) #>> '{periodes,tout,benefice}')::numeric end
  from public.profil p
  left join public.amitie a
    on (a.id_demandeur = p.id_user and a.id_destinataire = (select auth.uid()))
    or (a.id_destinataire = p.id_user and a.id_demandeur = (select auth.uid()))
  where (select auth.uid()) is not null and p.id_user <> (select auth.uid())
  order by lower(p.pseudo);
$$;

-- Duel avec un ami : mes statistiques et les siennes. null si on n'est pas amis.
create function public.duel(p_ami uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('moi', public.statistiques_duel((select auth.uid())), 'ami', public.statistiques_duel(p_ami))
  from public.amitie a
  where a.acceptee
    and ((a.id_demandeur = p_ami and a.id_destinataire = (select auth.uid()))
      or (a.id_destinataire = p_ami and a.id_demandeur = (select auth.uid())));
$$;

-- Envoie une demande. Si l'autre avait déjà demandé, les deux deviennent amis. Renvoie true si c'est le cas.
create function public.demander_ami(p_id_user uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Connexion requise' using errcode = '42501';
  end if;
  if p_id_user = v_user or not exists (select 1 from public.profil where id_user = p_id_user) then
    raise exception 'Utilisateur introuvable';
  end if;
  -- Une demande à la fois : deux personnes peuvent se demander en même temps.
  perform pg_advisory_xact_lock(hashtext('amitie'));
  update public.amitie set acceptee = true where id_demandeur = p_id_user and id_destinataire = v_user;
  if found then
    return true;
  end if;
  insert into public.amitie (id_demandeur, id_destinataire) values (v_user, p_id_user)
  on conflict (id_demandeur, id_destinataire) do nothing;
  return exists (
    select 1 from public.amitie where id_demandeur = v_user and id_destinataire = p_id_user and acceptee
  );
end;
$$;

-- Accepte une demande reçue.
create function public.accepter_ami(p_id_user uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  update public.amitie set acceptee = true where id_demandeur = p_id_user and id_destinataire = auth.uid();
  if not found then
    raise exception 'Cette demande n''existe plus';
  end if;
end;
$$;

-- Refuse ou annule une demande, ou retire un ami.
create function public.retirer_ami(p_id_user uuid)
returns void language sql security definer set search_path = ''
as $$
  delete from public.amitie
  where (id_demandeur = p_id_user and id_destinataire = (select auth.uid()))
     or (id_destinataire = p_id_user and id_demandeur = (select auth.uid()));
$$;

revoke execute on function
  public.mes_amis(), public.duel(uuid), public.statistiques_duel(uuid),
  public.demander_ami(uuid), public.accepter_ami(uuid), public.retirer_ami(uuid)
from public, anon, authenticated;
grant execute on function
  public.mes_amis(), public.duel(uuid), public.demander_ami(uuid), public.accepter_ami(uuid), public.retirer_ami(uuid)
to authenticated;

-- Demandes d'amis déjà annoncées sur le téléphone. Gardé même si la demande est annulée : demander et annuler en
-- boucle ne fait pas sonner le téléphone de l'autre, une notification par jour au plus entre deux personnes.
create table public.demande_annoncee (
  id_demandeur    uuid not null references public.profil (id_user) on delete cascade,
  id_destinataire uuid not null references public.profil (id_user) on delete cascade,
  annoncee_le     timestamptz not null default now(),
  primary key (id_demandeur, id_destinataire)
);
create index demande_annoncee_destinataire_idx on public.demande_annoncee (id_destinataire);

alter table public.demande_annoncee enable row level security;
revoke all on public.demande_annoncee from public, anon, authenticated;

-- Demandes en attente et pas encore annoncées, par personne ayant au moins un appareil. Sans p_destinataire : tout le monde.
create function public.demandes_a_annoncer(p_jeton text, p_destinataire uuid default null)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.verifier_jeton_cotes(p_jeton);
  return (
    with demandes as (
      select a.id_destinataire,
             jsonb_agg(jsonb_build_object('id_user', a.id_demandeur, 'pseudo', p.pseudo) order by a.created_at) as demandeurs
      from public.amitie a
      join public.profil p on p.id_user = a.id_demandeur
      where not a.acceptee and (p_destinataire is null or a.id_destinataire = p_destinataire)
        and not exists (
          select 1 from public.demande_annoncee d
          where d.id_demandeur = a.id_demandeur and d.id_destinataire = a.id_destinataire
            and (d.annoncee_le >= a.created_at or d.annoncee_le > now() - interval '1 day'))
      group by a.id_destinataire
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'destinataire', d.id_destinataire, 'demandeurs', d.demandeurs, 'appareils', t.appareils)), '[]'::jsonb)
    from demandes d
    cross join lateral (
      select jsonb_agg(jsonb_build_object('endpoint', x.endpoint, 'p256dh', x.p256dh, 'auth', x.auth)) as appareils
      from public.appareil x where x.id_user = d.id_destinataire
    ) t
    where t.appareils is not null
  );
end;
$$;

-- Après l'envoi.
create function public.demandes_annoncees(p_jeton text, p_destinataire uuid, p_demandeurs uuid[])
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform public.verifier_jeton_cotes(p_jeton);
  insert into public.demande_annoncee (id_demandeur, id_destinataire)
  select p.id_user, p_destinataire from public.profil p
  where p.id_user = any (p_demandeurs) and exists (select 1 from public.profil where id_user = p_destinataire)
  on conflict (id_demandeur, id_destinataire) do update set annoncee_le = now();
end;
$$;

revoke execute on function public.demandes_a_annoncer(text, uuid), public.demandes_annoncees(text, uuid, uuid[])
from public, anon, authenticated;
-- Appelées par le serveur sans session : c'est le jeton qui autorise.
grant execute on function public.demandes_a_annoncer(text, uuid), public.demandes_annoncees(text, uuid, uuid[]) to anon;

-- =====================================================================
-- 18. Données de référence
-- =====================================================================
-- Types principaux.
insert into public.type_item (libelle, nom_libre_requis) values
  ('Scellé', false),
  ('Booster', false),
  ('Carte', true),
  ('Autre', false),
  ('Random', true);

-- Précisions possibles pour un scellé.
insert into public.type_item (libelle, nom_libre_requis, id_parent)
select v.libelle, false, p.id_type_item
from (values ('ETB'), ('Display'), ('Coffret')) as v(libelle)
cross join public.type_item p
where p.libelle = 'Scellé';

insert into public.source (libelle, est_plateforme) values
  ('eBay', true),
  ('Vinted', true),
  ('Leboncoin', true),
  ('Boutique', false),
  ('RMP', false),
  ('Booster ouvert', false),
  ('Autre', false);

-- Produit générique pour les cartes (le nom précis va dans operation.nom_libre).
insert into public.produit (nom, statut, id_type_item, created_by)
select 'Carte', 'approved', id_type_item, null from public.type_item where libelle = 'Carte';
-- Produit générique pour les objets Random (même principe).
insert into public.produit (nom, statut, id_type_item, created_by)
select 'Random', 'approved', id_type_item, null from public.type_item where libelle = 'Random';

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

-- Catalogues de photos de chaque extension (TCGdex : cartes, TCGplayer : produits scellés).
update public.serie s set tcgdex_id = v.tcgdex_id, tcgplayer_group_id = v.groupe
from (values
  ('Règne Delta', 'me06', 24831),
  ('30ᵉ Anniversaire', '30th', 24722),
  ('Nuit Noire', 'me05', 24688),
  ('Chaos Ascendant', 'me04', 24655),
  ('Équilibre Parfait', 'me03', 24587),
  ('Héros Transcendants', 'me02.5', 24541),
  ('Flammes Fantasmagoriques', 'me02', 24448),
  ('Méga-Évolution', 'me01', 24380),
  ('Énergies Méga-Évolution', 'mee', 24461),
  ('Promos Méga-Évolution', 'mep', 24451),
  ('Flamme Blanche', 'sv10.5w', 24326),
  ('Foudre Noire', 'sv10.5b', 24325),
  ('Rivalités Destinées', 'sv10', 24269),
  ('Aventures Ensemble', 'sv09', 24073),
  ('Évolutions Prismatiques', 'sv08.5', 23821),
  ('Étincelles Déferlantes', 'sv08', 23651),
  ('Couronne Stellaire', 'sv07', 23537),
  ('Fable Nébuleuse', 'sv06.5', 23529),
  ('Mascarade Crépusculaire', 'sv06', 23473),
  ('Forces Temporelles', 'sv05', 23381),
  ('Destinées de Paldea', 'sv04.5', 23353),
  ('Faille Paradoxe', 'sv04', 23286),
  ('Mon premier combat', null, 23330),
  ('Pokémon 151', 'sv03.5', 23237),
  ('Flammes Obsidiennes', 'sv03', 23228),
  ('Évolutions à Paldea', 'sv02', 23120),
  ('Écarlate et Violet', 'sv01', 22873),
  ('Énergies Écarlate et Violet', 'sve', 24382),
  ('Promos Écarlate et Violet', 'svp', 22872),
  ('Zénith Suprême', 'swsh12.5', 17688),
  ('Tempête Argentée', 'swsh12', 3170),
  ('Origine Perdue', 'swsh11', 3118),
  ('Pokémon GO', 'swsh10.5', 3064),
  ('Astres Radieux', 'swsh10', 3040),
  ('Stars Étincelantes', 'swsh9', 2948),
  ('Poing de Fusion', 'swsh8', 2906),
  ('Célébrations', 'cel25', 2867),
  ('Évolution Céleste', 'swsh7', 2848),
  ('Règne de Glace', 'swsh6', 2807),
  ('Styles de Combat', 'swsh5', 2765),
  ('Destinées Radieuses', 'swsh4.5', 2754),
  ('Voltage Éclatant', 'swsh4', 2701),
  ('La Voie du Maître', 'swsh3.5', 2685),
  ('Ténèbres Embrasées', 'swsh3', 2675),
  ('Clash des Rebelles', 'swsh2', 2626),
  ('Épée et Bouclier', 'swsh1', 2585),
  ('Promos Épée et Bouclier', 'swshp', 2545),
  ('Destinées Occultes', 'sm115', 2480),
  ('Éclipse Cosmique', 'sm12', 2534),
  ('Harmonie des Esprits', 'sm11', 2464),
  ('Alliance Infaillible', 'sm10', 2420),
  ('Détective Pikachu', 'det1', 2409),
  ('Duo de Choc', 'sm9', 2377),
  ('Tonnerre Perdu', 'sm8', 2328),
  ('Majesté des Dragons', 'sm7.5', 2295),
  ('Tempête Céleste', 'sm7', 2278),
  ('Lumière Interdite', 'sm6', 2209),
  ('Ultra-Prisme', 'sm5', 2178),
  ('Invasion Carmin', 'sm4', 2071),
  ('Légendes Brillantes', 'sm3.5', 2054),
  ('Ombres Ardentes', 'sm3', 1957),
  ('Kit du Dresseur SL (Lougarox)', 'tk-sm-l', 2069),
  ('Kit du Dresseur SL (Raichu d''Alola)', 'tk-sm-r', 2069),
  ('Gardiens Ascendants', 'sm2', 1919),
  ('Soleil et Lune', 'sm1', 1863),
  ('Promos Soleil et Lune', 'smp', 1861),
  ('Évolutions', 'xy12', 1842),
  ('Offensive Vapeur', 'xy11', 1815),
  ('Kit du Dresseur XY (Pikachu Catcheur)', 'tk-xy-p', 1796),
  ('Kit du Dresseur XY (Suicune)', 'tk-xy-su', 1796),
  ('Impact des Destins', 'xy10', 1780),
  ('Générations', 'g1', 1728),
  ('Rupture TURBO', 'xy9', 1701),
  ('Impulsion TURBO', 'xy8', 1661),
  ('Kit du Dresseur XY (Latias)', 'tk-xy-latia', 1536),
  ('Kit du Dresseur XY (Latios)', 'tk-xy-latio', 1536),
  ('Origines Antiques', 'xy7', 1576),
  ('Kit du Dresseur XY (Scalproie)', 'tk-xy-b', 1533),
  ('Kit du Dresseur XY (Grodoudou)', 'tk-xy-w', 1533),
  ('Ciel Rugissant', 'xy6', 1534),
  ('Double Danger', 'dc1', 1525),
  ('Primo-Choc', 'xy5', 1509),
  ('Vigueur Spectrale', 'xy4', 1494),
  ('Poings Furieux', 'xy3', 1481),
  ('Kit du Dresseur XY (Nymphali)', 'tk-xy-sy', 1532),
  ('Kit du Dresseur XY (Bruyverne)', 'tk-xy-n', 1532),
  ('Étincelles', 'xy2', 1464),
  ('XY', 'xy1', 1387),
  ('Bienvenue à Kalos', 'xy0', 1522),
  ('Promos X&Y', 'xyp', 1451),
  ('Explosion Plasma', 'bw10', 1370),
  ('Glaciation Plasma', 'bw9', 1382),
  ('Tempête Plasma', 'bw8', 1413),
  ('Frontières Franchies', 'bw7', 1408),
  ('Coffre des Dragons', 'dv1', 1426),
  ('Dragons Exaltés', 'bw6', 1394),
  ('Explorateurs Obscurs', 'bw5', 1386),
  ('Destinées Futures', 'bw4', 1412),
  ('Nobles Victoires', 'bw3', 1385),
  ('Kit du Dresseur NB (Excadrill)', 'tk-bw-e', 1538),
  ('Kit du Dresseur NB (Zoroark)', 'tk-bw-z', 1538),
  ('Pouvoirs Émergents', 'bw2', 1424),
  ('Promos Noir et Blanc', 'bwp', 1407),
  ('Noir & Blanc', 'bw1', 1400),
  ('L''Appel des Légendes', 'col1', 1415),
  ('Triomphe', 'hgss4', 1381),
  ('Indomptable', 'hgss3', 1403),
  ('Déchaînement', 'hgss2', 1399),
  ('Kit du Dresseur HS (Léviator)', 'tk-hs-g', 1540),
  ('Kit du Dresseur HS (Raichu)', 'tk-hs-r', 1540),
  ('HeartGold SoulSilver', 'hgss1', 1402),
  ('Promos HeartGold SoulSilver', 'hgssp', 1453),
  ('Pokémon Rumble', null, 1433),
  ('Arceus', null, 1391),
  ('Rivaux Émergeants', 'pl2', 1367),
  ('Vainqueurs Suprêmes', 'pl3', 1384),
  ('Platine', 'pl1', 1406),
  ('Tempête', 'dp7', 1369),
  ('Éveil des Légendes', 'dp6', 1417),
  ('Aube Majestueuse', 'dp5', 1390),
  ('Duels au Sommet', 'dp4', 1405),
  ('Merveilles Secrètes', 'dp3', 1380),
  ('Kit du Dresseur DP (Manaphy)', 'tk-dp-m', 1541),
  ('Kit du Dresseur DP (Lucario)', 'tk-dp-l', 1541),
  ('Trésors Mystérieux', 'dp2', 1368),
  ('Promos Diamant et Perle', 'dpp', 1421),
  ('Diamant & Perle', 'dp1', 1430),
  ('Promos Nintendo', 'np', 1423),
  ('Gardiens du Pouvoir', 'ex16', 1383),
  ('Île des Dragons', 'ex15', 1411),
  ('Créateurs de Légendes', 'ex12', 1378),
  ('Fantômes Holon', 'ex13', 1379),
  ('Kit du Dresseur EX 2 (Posipi)', 'tk-ex-p', 1542),
  ('Kit du Dresseur EX 2 (Négapi)', 'tk-ex-m', 1542),
  ('Espèces Delta', 'ex11', 1429),
  ('Forces Cachées', 'ex10', 1398),
  ('Gardiens de Cristal', 'ex14', 1395),
  ('Tempête de Sable', 'ex2', 1392),
  ('Émeraude', 'ex9', 1410),
  ('Deoxys', 'ex8', 1404),
  ('Rouge Feu & Vert Feuille', 'ex6', 1419),
  ('Légendes Oubliées', 'ex5', 1416),
  ('Kit du Dresseur EX (Latias)', 'tk-ex-latia', 1543),
  ('Kit du Dresseur EX (Latios)', 'tk-ex-latio', 1543),
  ('Dragon', 'ex3', 1376),
  ('Team Magma vs Team Aqua', 'ex4', 1377),
  ('Rubis & Saphir', 'ex1', 1393),
  ('Aquapolis', 'ecard2', 1397),
  ('Expédition', 'ecard1', 1375),
  ('Neo Destiny', 'neo4', 1444),
  ('Neo Revelation', 'neo3', 1389),
  ('Neo Discovery', 'neo2', 1434),
  ('Neo Genesis', 'neo1', 1396),
  ('Pikachu World Collection', null, 2205),
  ('Team Rocket', 'base5', 1373),
  ('Fossile', 'base3', 630),
  ('Jungle', 'base2', 635),
  ('Set de base', 'base1', 604),
  ('Promos Wizards', 'basep', 1418),
  ('2026 Promo McDonald''s', null, 24938),
  ('2024 Promo McDonald''s', '2024sv', 24163),
  ('2023 Promo McDonald''s', '2023sv', 23306),
  ('2022 Promo McDonald''s', '2022swsh', 3150),
  ('2021 Promo McDonald''s', '2021swsh', 2782),
  ('2019 Promo McDonald''s', '2019sm-fr', 2555),
  ('2018 Promo McDonald''s', '2018sm-fr', 2364),
  ('2017 Promo McDonald''s', '2017sm', 2148),
  ('2016 Promo McDonald''s', '2016xy', 3087),
  ('2015 Promo McDonald''s', '2015xy', 1694),
  ('2014 Promo McDonald''s', '2014xy', 1692),
  ('2013 Promo McDonald''s', '2013bw', null),
  ('2012 Promo McDonald''s', '2012bw', 1427),
  ('2011 Promo McDonald''s', '2011bw', 1401)
) as v(nom, tcgdex_id, groupe)
where s.nom = v.nom;

-- Sous-sets de cartes (TCGdex : noms français, TCGplayer : photos quand TCGdex n'en a pas).
update public.serie s set tcgdex_complement = v.tcgdex_id, tcgplayer_complement = v.groupe
from (values
  ('30ᵉ Anniversaire', '30th-c', 24837),
  ('Zénith Suprême', 'swsh12.5gg', 17689),
  ('Tempête Argentée', 'swsh12tg', 17674),
  ('Origine Perdue', 'swsh11tg', 3172),
  ('Astres Radieux', 'swsh10tg', 3068),
  ('Stars Étincelantes', 'swsh9tg', 3020),
  ('Célébrations', 'cel25cc', 2931),
  ('Destinées Radieuses', 'swsh4.5sv', 2781),
  ('Destinées Occultes', 'sma', 2594),
  ('Générations', 'rc', 1729)
) as v(nom, tcgdex_id, groupe)
where s.nom = v.nom;

-- Catalogue des produits scellés de chaque extension (ETB, displays, bundles, coffrets, boosters, blisters...),
-- avec leur photo TCGplayer. Titres traduits depuis les noms anglais de TCGplayer. Déjà présents : ignorés.
insert into public.produit (nom, statut, id_type_item, id_serie, image_url, created_by)
select v.nom, 'approved', t.id_type_item, s.id_serie, v.image_url, null
from (values
  ('Tripack Règne Delta (Otaria)', 'Scellé', 'Règne Delta', 'https://tcgplayer-cdn.tcgplayer.com/product/712093_400w.jpg'),
  ('Display Règne Delta', 'Display', 'Règne Delta', 'https://tcgplayer-cdn.tcgplayer.com/product/712094_400w.jpg'),
  ('Bundle Règne Delta', 'Coffret', 'Règne Delta', 'https://tcgplayer-cdn.tcgplayer.com/product/712097_400w.jpg'),
  ('Booster Règne Delta', 'Booster', 'Règne Delta', 'https://tcgplayer-cdn.tcgplayer.com/product/712099_400w.jpg'),
  ('Kit Avant-Première Règne Delta', 'Coffret', 'Règne Delta', 'https://tcgplayer-cdn.tcgplayer.com/product/712101_400w.jpg'),
  ('ETB Règne Delta', 'ETB', 'Règne Delta', 'https://tcgplayer-cdn.tcgplayer.com/product/712102_400w.jpg'),
  ('ETB Pokémon Center Règne Delta', 'ETB', 'Règne Delta', 'https://tcgplayer-cdn.tcgplayer.com/product/712104_400w.jpg'),
  ('Blister premium Règne Delta (Pharamp évolutions)', 'Scellé', 'Règne Delta', 'https://tcgplayer-cdn.tcgplayer.com/product/712106_400w.jpg'),
  ('Blister premium Règne Delta (Goupelin évolutions)', 'Scellé', 'Règne Delta', 'https://tcgplayer-cdn.tcgplayer.com/product/712107_400w.jpg'),
  ('Blister Règne Delta (Fluvetin)', 'Scellé', 'Règne Delta', 'https://tcgplayer-cdn.tcgplayer.com/product/712108_400w.jpg'),
  ('Blister Règne Delta (Keldeo)', 'Scellé', 'Règne Delta', null),
  ('Blister Règne Delta (Xerneas)', 'Scellé', 'Règne Delta', 'https://tcgplayer-cdn.tcgplayer.com/product/712110_400w.jpg'),
  ('Booster sleeved Règne Delta', 'Booster', 'Règne Delta', 'https://tcgplayer-cdn.tcgplayer.com/product/712112_400w.jpg'),
  ('Booster 30ᵉ Anniversaire', 'Booster', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/696613_400w.jpg'),
  ('ETB 30ᵉ Anniversaire', 'ETB', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704143_400w.jpg'),
  ('ETB Pokémon Center 30ᵉ Anniversaire', 'ETB', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704144_400w.jpg'),
  ('Coffret stickers 30ᵉ Anniversaire (Noadkoko d''Alola)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704145_400w.jpg'),
  ('Coffret stickers 30ᵉ Anniversaire (Lucario)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704146_400w.jpg'),
  ('Duopack 30ᵉ Anniversaire', 'Scellé', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704148_400w.jpg'),
  ('Pokébox ex 30ᵉ Anniversaire (version internationale, Nymphali ex)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704149_400w.jpg'),
  ('Pokébox ex 30ᵉ Anniversaire (version internationale, Amphinobi ex)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704150_400w.jpg'),
  ('Coffret K.O. 30ᵉ Anniversaire', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704152_400w.jpg'),
  ('Coffret poster 30ᵉ Anniversaire', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704153_400w.jpg'),
  ('Coffret Nymphali ex 30ᵉ Anniversaire', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704155_400w.jpg'),
  ('Coffret Amphinobi ex 30ᵉ Anniversaire', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704168_400w.jpg'),
  ('Coffret classeur 30ᵉ Anniversaire', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704169_400w.jpg'),
  ('Bundle 30ᵉ Anniversaire', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704171_400w.jpg'),
  ('Mini Tin 30ᵉ Anniversaire (Mentali)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704176_400w.jpg'),
  ('Mini Tin 30ᵉ Anniversaire (Pikachu Jour)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704177_400w.jpg'),
  ('Mini Tin 30ᵉ Anniversaire (Mew)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704178_400w.jpg'),
  ('Mini Tin 30ᵉ Anniversaire (Lokhlass)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704179_400w.jpg'),
  ('Mini Tin 30ᵉ Anniversaire (Sulfura)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704180_400w.jpg'),
  ('Mini Tin 30ᵉ Anniversaire (Électhor)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704181_400w.jpg'),
  ('Mini Tin 30ᵉ Anniversaire (Noctali)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704182_400w.jpg'),
  ('Mini Tin 30ᵉ Anniversaire (Mewtwo)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704183_400w.jpg'),
  ('Mini Tin 30ᵉ Anniversaire (Pikachu Nuit)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704184_400w.jpg'),
  ('Mini Tin 30ᵉ Anniversaire (Amphinobi)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704185_400w.jpg'),
  ('Display de Mini Tins 30ᵉ Anniversaire', 'Display', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704186_400w.jpg'),
  ('Deck de combat 30ᵉ Anniversaire (Mentali ex)', 'Scellé', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704187_400w.jpg'),
  ('Deck de combat 30ᵉ Anniversaire (Noctali ex)', 'Scellé', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704188_400w.jpg'),
  ('Coffret Premium Métamorph 30ᵉ Anniversaire', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704189_400w.jpg'),
  ('Coffret Ultra-Premium 30ᵉ Anniversaire (Jour)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704190_400w.jpg'),
  ('Coffret Ultra-Premium 30ᵉ Anniversaire (Nuit)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704191_400w.jpg'),
  ('Lot 30ᵉ Anniversaire', 'Scellé', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704192_400w.jpg'),
  ('Coffret figurine 30ᵉ Anniversaire (Mew)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704193_400w.jpg'),
  ('Coffret figurine 30ᵉ Anniversaire (Mewtwo)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/704194_400w.jpg'),
  ('Pokébox ex 30ᵉ Anniversaire (version boutique, Amphinobi ex)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/718673_400w.jpg'),
  ('Pokébox ex 30ᵉ Anniversaire (version boutique, Nymphali ex)', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/718674_400w.jpg'),
  ('Bundle Costco Pokémon 2-Pack Trainer Box and 30ᵉ Anniversaire', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/729930_400w.jpg'),
  ('Mini Tin Pokémon 4-Pack 30ᵉ Anniversaire', 'Coffret', '30ᵉ Anniversaire', 'https://tcgplayer-cdn.tcgplayer.com/product/735958_400w.jpg'),
  ('Tripack Nuit Noire (Opermine)', 'Scellé', 'Nuit Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/692938_400w.jpg'),
  ('Display Nuit Noire', 'Display', 'Nuit Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/692939_400w.jpg'),
  ('Bundle Nuit Noire', 'Coffret', 'Nuit Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/692942_400w.jpg'),
  ('Booster Nuit Noire', 'Booster', 'Nuit Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/692944_400w.jpg'),
  ('Kit Avant-Première Nuit Noire', 'Coffret', 'Nuit Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/692946_400w.jpg'),
  ('ETB Nuit Noire', 'ETB', 'Nuit Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/692947_400w.jpg'),
  ('ETB Pokémon Center Nuit Noire', 'ETB', 'Nuit Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/692949_400w.jpg'),
  ('Blister premium Nuit Noire (Ectoplasma évolutions)', 'Scellé', 'Nuit Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/692951_400w.jpg'),
  ('Blister premium Nuit Noire (Luxray évolutions)', 'Scellé', 'Nuit Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/692952_400w.jpg'),
  ('Blister premium Nuit Noire (Ptyranidur, Rexillius)', 'Scellé', 'Nuit Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/692953_400w.jpg'),
  ('Blister premium Nuit Noire (Amagara, Dragmara)', 'Scellé', 'Nuit Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/692954_400w.jpg'),
  ('Blister Nuit Noire (Ramoloss)', 'Scellé', 'Nuit Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/692955_400w.jpg'),
  ('Booster sleeved Nuit Noire', 'Booster', 'Nuit Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/692957_400w.jpg'),
  ('Display Kit Avant-Première Nuit Noire', 'Display', 'Nuit Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/693586_400w.jpg'),
  ('Display Chaos Ascendant', 'Display', 'Chaos Ascendant', 'https://tcgplayer-cdn.tcgplayer.com/product/684444_400w.jpg'),
  ('Booster Chaos Ascendant', 'Booster', 'Chaos Ascendant', 'https://tcgplayer-cdn.tcgplayer.com/product/684446_400w.jpg'),
  ('Booster sleeved Chaos Ascendant', 'Booster', 'Chaos Ascendant', 'https://tcgplayer-cdn.tcgplayer.com/product/684448_400w.jpg'),
  ('ETB Chaos Ascendant', 'ETB', 'Chaos Ascendant', 'https://tcgplayer-cdn.tcgplayer.com/product/684450_400w.jpg'),
  ('ETB Pokémon Center Chaos Ascendant', 'ETB', 'Chaos Ascendant', 'https://tcgplayer-cdn.tcgplayer.com/product/684452_400w.jpg'),
  ('Kit Avant-Première Chaos Ascendant', 'Coffret', 'Chaos Ascendant', 'https://tcgplayer-cdn.tcgplayer.com/product/684454_400w.jpg'),
  ('Display Kit Avant-Première Chaos Ascendant', 'Display', 'Chaos Ascendant', 'https://tcgplayer-cdn.tcgplayer.com/product/684455_400w.jpg'),
  ('Bundle Chaos Ascendant', 'Coffret', 'Chaos Ascendant', 'https://tcgplayer-cdn.tcgplayer.com/product/684456_400w.jpg'),
  ('Blister Chaos Ascendant (Toxizap)', 'Scellé', 'Chaos Ascendant', 'https://tcgplayer-cdn.tcgplayer.com/product/684457_400w.jpg'),
  ('Tripack Chaos Ascendant (Reptincel)', 'Scellé', 'Chaos Ascendant', 'https://tcgplayer-cdn.tcgplayer.com/product/684458_400w.jpg'),
  ('Blister premium Chaos Ascendant (Pohmarmotte évolutions)', 'Scellé', 'Chaos Ascendant', 'https://tcgplayer-cdn.tcgplayer.com/product/684459_400w.jpg'),
  ('Blister premium Chaos Ascendant (Libégon évolutions)', 'Scellé', 'Chaos Ascendant', 'https://tcgplayer-cdn.tcgplayer.com/product/684460_400w.jpg'),
  ('Blister Chaos Ascendant (Zacian/Mimiqui)', 'Scellé', 'Chaos Ascendant', 'https://tcgplayer-cdn.tcgplayer.com/product/696144_400w.jpg'),
  ('Blister Chaos Ascendant (Reshiram/Sulfura)', 'Scellé', 'Chaos Ascendant', 'https://tcgplayer-cdn.tcgplayer.com/product/696150_400w.jpg'),
  ('Tripack Équilibre Parfait (Germignon)', 'Scellé', 'Équilibre Parfait', 'https://tcgplayer-cdn.tcgplayer.com/product/672393_400w.jpg'),
  ('Display Équilibre Parfait', 'Display', 'Équilibre Parfait', 'https://tcgplayer-cdn.tcgplayer.com/product/672394_400w.jpg'),
  ('Bundle Équilibre Parfait', 'Coffret', 'Équilibre Parfait', 'https://tcgplayer-cdn.tcgplayer.com/product/672396_400w.jpg'),
  ('Booster Équilibre Parfait', 'Booster', 'Équilibre Parfait', 'https://tcgplayer-cdn.tcgplayer.com/product/672398_400w.jpg'),
  ('Kit Avant-Première Équilibre Parfait', 'Coffret', 'Équilibre Parfait', 'https://tcgplayer-cdn.tcgplayer.com/product/672400_400w.jpg'),
  ('ETB Équilibre Parfait', 'ETB', 'Équilibre Parfait', 'https://tcgplayer-cdn.tcgplayer.com/product/672401_400w.jpg'),
  ('ETB Pokémon Center Équilibre Parfait', 'ETB', 'Équilibre Parfait', 'https://tcgplayer-cdn.tcgplayer.com/product/672404_400w.jpg'),
  ('Blister premium Équilibre Parfait (Méganium évolutions)', 'Scellé', 'Équilibre Parfait', 'https://tcgplayer-cdn.tcgplayer.com/product/672406_400w.jpg'),
  ('Blister premium Équilibre Parfait (Pyrobut évolutions)', 'Scellé', 'Équilibre Parfait', 'https://tcgplayer-cdn.tcgplayer.com/product/672407_400w.jpg'),
  ('Blister premium Équilibre Parfait (Steelix évolutions)', 'Scellé', 'Équilibre Parfait', 'https://tcgplayer-cdn.tcgplayer.com/product/672408_400w.jpg'),
  ('Blister premium Équilibre Parfait (Gamblast évolutions)', 'Scellé', 'Équilibre Parfait', 'https://tcgplayer-cdn.tcgplayer.com/product/672409_400w.jpg'),
  ('Blister Équilibre Parfait (Makuhita)', 'Scellé', 'Équilibre Parfait', 'https://tcgplayer-cdn.tcgplayer.com/product/672410_400w.jpg'),
  ('Booster sleeved Équilibre Parfait', 'Booster', 'Équilibre Parfait', 'https://tcgplayer-cdn.tcgplayer.com/product/672412_400w.jpg'),
  ('Display Kit Avant-Première Équilibre Parfait', 'Display', 'Équilibre Parfait', 'https://tcgplayer-cdn.tcgplayer.com/product/690172_400w.jpg'),
  ('Fun Pack Équilibre Parfait', 'Booster', 'Équilibre Parfait', 'https://tcgplayer-cdn.tcgplayer.com/product/715707_400w.jpg'),
  ('Coffret Méga-Evolution: - Erika Héros Transcendants', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/666906_400w.jpg'),
  ('Coffret Méga-Evolution: - Larry Héros Transcendants', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/666907_400w.jpg'),
  ('Coffret stickers Méga-Evolution: - Salamèche Héros Transcendants', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/666908_400w.jpg'),
  ('Coffret stickers Méga-Evolution: - Fantominus Héros Transcendants', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/666909_400w.jpg'),
  ('ETB Héros Transcendants', 'ETB', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/668496_400w.jpg'),
  ('ETB Pokémon Center Héros Transcendants', 'ETB', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/668497_400w.jpg'),
  ('Mini Tin s 5-Pack Héros Transcendants', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/668530_400w.jpg'),
  ('Mini Tin Héros Transcendants (Pikachu & Gruikui)', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/668531_400w.jpg'),
  ('Mini Tin Héros Transcendants (Riolu & Darumarond)', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/668532_400w.jpg'),
  ('Mini Tin Héros Transcendants (Zorua & Nigosier)', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/668533_400w.jpg'),
  ('Mini Tin Héros Transcendants (Togepi & Kaiminus)', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/668534_400w.jpg'),
  ('Mini Tin Héros Transcendants (Mélofée & Germignon)', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/668535_400w.jpg'),
  ('Coffret poster Premium : Méga-Lucario Héros Transcendants', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/668536_400w.jpg'),
  ('Coffret poster Premium : Méga-Gardevoir Héros Transcendants', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/668537_400w.jpg'),
  ('Bundle Héros Transcendants', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/668541_400w.jpg'),
  ('Coffret pin''s First Partenaires Deluxe Héros Transcendants', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/672391_400w.jpg'),
  ('Booster Héros Transcendants', 'Booster', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/672434_400w.jpg'),
  ('Coffret Méga-Méganium ex Héros Transcendants', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/672733_400w.jpg'),
  ('Coffret Méga-Roitiflam ex Héros Transcendants', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/672734_400w.jpg'),
  ('Coffret Méga-Aligatueur ex Héros Transcendants', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/672735_400w.jpg'),
  ('Display de Mini Tins Héros Transcendants', 'Display', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/679556_400w.jpg'),
  ('Display de bundles Héros Transcendants', 'Display', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/692362_400w.jpg'),
  ('Coffret Costco Mega ex Bundle Héros Transcendants', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/692541_400w.jpg'),
  ('Pokébox Héros Transcendants (Méga-Roitiflam ex)', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/702496_400w.jpg'),
  ('Pokébox Héros Transcendants (Méga-Aligatueur ex)', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/702497_400w.jpg'),
  ('Pokébox Héros Transcendants (Méga-Méganium ex)', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/702498_400w.jpg'),
  ('Coffret Premium Focused Fighters Héros Transcendants', 'Coffret', 'Héros Transcendants', 'https://tcgplayer-cdn.tcgplayer.com/product/706959_400w.jpg'),
  ('ETB Pokémon Center Flammes Fantasmagoriques', 'ETB', 'Flammes Fantasmagoriques', 'https://tcgplayer-cdn.tcgplayer.com/product/654135_400w.jpg'),
  ('ETB Flammes Fantasmagoriques', 'ETB', 'Flammes Fantasmagoriques', 'https://tcgplayer-cdn.tcgplayer.com/product/654136_400w.jpg'),
  ('Display Flammes Fantasmagoriques', 'Display', 'Flammes Fantasmagoriques', 'https://tcgplayer-cdn.tcgplayer.com/product/654137_400w.jpg'),
  ('Booster Flammes Fantasmagoriques', 'Booster', 'Flammes Fantasmagoriques', 'https://tcgplayer-cdn.tcgplayer.com/product/654144_400w.jpg'),
  ('Booster sleeved Flammes Fantasmagoriques', 'Booster', 'Flammes Fantasmagoriques', 'https://tcgplayer-cdn.tcgplayer.com/product/654145_400w.jpg'),
  ('Blister premium Flammes Fantasmagoriques (Pomdorochi)', 'Scellé', 'Flammes Fantasmagoriques', 'https://tcgplayer-cdn.tcgplayer.com/product/654146_400w.jpg'),
  ('Blister premium Flammes Fantasmagoriques (Braségali)', 'Scellé', 'Flammes Fantasmagoriques', 'https://tcgplayer-cdn.tcgplayer.com/product/654147_400w.jpg'),
  ('Blister Flammes Fantasmagoriques (Farfaduvet)', 'Scellé', 'Flammes Fantasmagoriques', 'https://tcgplayer-cdn.tcgplayer.com/product/654150_400w.jpg'),
  ('Blister Flammes Fantasmagoriques (Doudouvet)', 'Scellé', 'Flammes Fantasmagoriques', 'https://tcgplayer-cdn.tcgplayer.com/product/654151_400w.jpg'),
  ('Tripack Flammes Fantasmagoriques (Farfuret)', 'Scellé', 'Flammes Fantasmagoriques', 'https://tcgplayer-cdn.tcgplayer.com/product/654154_400w.jpg'),
  ('Tripack Flammes Fantasmagoriques (Dimoret)', 'Scellé', 'Flammes Fantasmagoriques', 'https://tcgplayer-cdn.tcgplayer.com/product/654156_400w.jpg'),
  ('Bundle Flammes Fantasmagoriques', 'Coffret', 'Flammes Fantasmagoriques', 'https://tcgplayer-cdn.tcgplayer.com/product/654160_400w.jpg'),
  ('Display Kit Avant-Première Flammes Fantasmagoriques', 'Display', 'Flammes Fantasmagoriques', 'https://tcgplayer-cdn.tcgplayer.com/product/654164_400w.jpg'),
  ('Kit Avant-Première Flammes Fantasmagoriques', 'Coffret', 'Flammes Fantasmagoriques', 'https://tcgplayer-cdn.tcgplayer.com/product/662725_400w.jpg'),
  ('Blister premium Flammes Fantasmagoriques (Arven''s Rongrigou)', 'Scellé', 'Flammes Fantasmagoriques', 'https://tcgplayer-cdn.tcgplayer.com/product/668931_400w.jpg'),
  ('Blister premium Flammes Fantasmagoriques (Ethan''s Volcaropod)', 'Scellé', 'Flammes Fantasmagoriques', 'https://tcgplayer-cdn.tcgplayer.com/product/672588_400w.jpg'),
  ('Fun Pack Flammes Fantasmagoriques', 'Booster', 'Flammes Fantasmagoriques', 'https://tcgplayer-cdn.tcgplayer.com/product/715708_400w.jpg'),
  ('ETB Méga-Évolution (Méga-Gardevoir)', 'ETB', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/644279_400w.jpg'),
  ('ETB Pokémon Center Méga-Évolution (Méga-Lucario)', 'ETB', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/644282_400w.jpg'),
  ('Display Méga-Évolution', 'Display', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/644298_400w.jpg'),
  ('Display amélioré Méga-Évolution', 'Display', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/644300_400w.jpg'),
  ('Booster Méga-Évolution', 'Booster', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/644352_400w.jpg'),
  ('Booster sleeved Méga-Évolution', 'Booster', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/644354_400w.jpg'),
  ('Tripack Méga-Évolution (Akwakwak)', 'Scellé', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/644356_400w.jpg'),
  ('Tripack Méga-Évolution (Psykokwak)', 'Scellé', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/644357_400w.jpg'),
  ('Blister Méga-Évolution (Baudrive)', 'Scellé', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/644358_400w.jpg'),
  ('Blister [Grodrive Méga-Évolution', 'Scellé', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/644359_400w.jpg'),
  ('Blister premium Méga-Évolution (Tyranocif)', 'Scellé', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/644360_400w.jpg'),
  ('Blister premium Méga-Évolution (Miascarade)', 'Scellé', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/644361_400w.jpg'),
  ('Bundle Méga-Évolution', 'Coffret', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/644362_400w.jpg'),
  ('Kit Avant-Première Méga-Évolution', 'Coffret', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/644363_400w.jpg'),
  ('Display Kit Avant-Première Méga-Évolution', 'Display', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/644733_400w.jpg'),
  ('ETB Méga-Évolution (Méga-Lucario)', 'ETB', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/648394_400w.jpg'),
  ('ETB Pokémon Center Méga-Évolution (Méga-Gardevoir)', 'ETB', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/648415_400w.jpg'),
  ('Display de Mini Tins Méga-Heroes Méga-Évolution', 'Display', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/649392_400w.jpg'),
  ('Mini Tin Méga-Heroes Méga-Évolution (Méga-Gardevoir)', 'Coffret', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/649394_400w.jpg'),
  ('Mini Tin Méga-Heroes Méga-Évolution (Méga-Kangourex)', 'Coffret', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/649395_400w.jpg'),
  ('Mini Tin Méga-Heroes Méga-Évolution (Méga-Latias)', 'Coffret', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/649397_400w.jpg'),
  ('Mini Tin Méga-Heroes Méga-Évolution (Méga-Lucario)', 'Coffret', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/649400_400w.jpg'),
  ('Mini Tin Méga-Heroes Méga-Évolution (Méga-Florizarre)', 'Coffret', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/649401_400w.jpg'),
  ('Blister Méga-Évolution (Wailord)', 'Scellé', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/657489_400w.jpg'),
  ('Blister Méga-Évolution (Lougaroc)', 'Scellé', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/657490_400w.jpg'),
  ('Fun Pack Méga-Évolution', 'Booster', 'Méga-Évolution', 'https://tcgplayer-cdn.tcgplayer.com/product/715706_400w.jpg'),
  ('ETB Pokémon Center Flamme Blanche', 'ETB', 'Flamme Blanche', 'https://tcgplayer-cdn.tcgplayer.com/product/630688_400w.jpg'),
  ('ETB Flamme Blanche', 'ETB', 'Flamme Blanche', 'https://tcgplayer-cdn.tcgplayer.com/product/630689_400w.jpg'),
  ('Coffret classeur Flamme Blanche', 'Coffret', 'Flamme Blanche', 'https://tcgplayer-cdn.tcgplayer.com/product/630695_400w.jpg'),
  ('Bundle Flamme Blanche', 'Coffret', 'Flamme Blanche', 'https://tcgplayer-cdn.tcgplayer.com/product/630696_400w.jpg'),
  ('Display de bundles Flamme Blanche', 'Display', 'Flamme Blanche', 'https://tcgplayer-cdn.tcgplayer.com/product/630698_400w.jpg'),
  ('Booster Flamme Blanche', 'Booster', 'Flamme Blanche', 'https://tcgplayer-cdn.tcgplayer.com/product/630699_400w.jpg'),
  ('Coffret stickers Flamme Blanche', 'Coffret', 'Flamme Blanche', 'https://tcgplayer-cdn.tcgplayer.com/product/630700_400w.jpg'),
  ('Coffret poster Binder & Unova Flamme Blanche', 'Coffret', 'Flamme Blanche', 'https://tcgplayer-cdn.tcgplayer.com/product/685927_400w.jpg'),
  ('Coffret classeur Foudre Noire', 'Coffret', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/630430_400w.jpg'),
  ('Bundle Foudre Noire', 'Coffret', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/630431_400w.jpg'),
  ('Display de bundles Foudre Noire', 'Display', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/630433_400w.jpg'),
  ('Booster Foudre Noire', 'Booster', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/630434_400w.jpg'),
  ('Mini Tin Unova Foudre Noire (Miasmax & Gaulet)', 'Coffret', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/630438_400w.jpg'),
  ('Mini Tin Unova Foudre Noire (Lugulabre & Zorua)', 'Coffret', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/630439_400w.jpg'),
  ('Mini Tin Unova Foudre Noire (Crocorible & Minotaupe)', 'Coffret', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/630440_400w.jpg'),
  ('Mini Tin Unova Foudre Noire (Pyrax & Emolga)', 'Coffret', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/630441_400w.jpg'),
  ('Mini Tin Unova Foudre Noire (Fragilady & Whimsicot)', 'Coffret', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/630442_400w.jpg'),
  ('Mini Tin Unova Foudre Noire (Shaofouine & Cliticlic)', 'Coffret', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/630443_400w.jpg'),
  ('Mini Tin Unova Foudre Noire (Mamanbo & Coupenotte)', 'Coffret', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/630444_400w.jpg'),
  ('Mini Tin Unova Foudre Noire (Elektross & Mygavolt)', 'Coffret', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/630445_400w.jpg'),
  ('Display de Mini Tins Unova Foudre Noire', 'Display', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/630446_400w.jpg'),
  ('Coffret poster Unova Foudre Noire', 'Coffret', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/630612_400w.jpg'),
  ('Coffret stickers Foudre Noire', 'Coffret', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/630614_400w.jpg'),
  ('Pokébox Unova Vic i Illustration Collection Foudre Noire', 'Coffret', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/630615_400w.jpg'),
  ('ETB Foudre Noire', 'ETB', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/630686_400w.jpg'),
  ('ETB Pokémon Center Foudre Noire', 'ETB', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/630687_400w.jpg'),
  ('Coffret Premium Unova Heavy Hitters Foudre Noire', 'Coffret', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/668632_400w.jpg'),
  ('Coffret poster Binder & Unova Foudre Noire', 'Coffret', 'Foudre Noire', 'https://tcgplayer-cdn.tcgplayer.com/product/685926_400w.jpg'),
  ('ETB Pokémon Center Rivalités Destinées', 'ETB', 'Rivalités Destinées', 'https://tcgplayer-cdn.tcgplayer.com/product/624675_400w.jpg'),
  ('ETB Rivalités Destinées', 'ETB', 'Rivalités Destinées', 'https://tcgplayer-cdn.tcgplayer.com/product/624676_400w.jpg'),
  ('Display Rivalités Destinées', 'Display', 'Rivalités Destinées', 'https://tcgplayer-cdn.tcgplayer.com/product/624679_400w.jpg'),
  ('Booster Rivalités Destinées', 'Booster', 'Rivalités Destinées', 'https://tcgplayer-cdn.tcgplayer.com/product/624683_400w.jpg'),
  ('Booster sleeved Rivalités Destinées', 'Booster', 'Rivalités Destinées', 'https://tcgplayer-cdn.tcgplayer.com/product/624684_400w.jpg'),
  ('Bundle Rivalités Destinées', 'Coffret', 'Rivalités Destinées', 'https://tcgplayer-cdn.tcgplayer.com/product/625670_400w.jpg'),
  ('Kit Avant-Première Rivalités Destinées', 'Coffret', 'Rivalités Destinées', 'https://tcgplayer-cdn.tcgplayer.com/product/625677_400w.jpg'),
  ('Tripack Rivalités Destinées (Kangourex)', 'Scellé', 'Rivalités Destinées', 'https://tcgplayer-cdn.tcgplayer.com/product/625683_400w.jpg'),
  ('Tripack Rivalités Destinées (Zéblitz)', 'Scellé', 'Rivalités Destinées', 'https://tcgplayer-cdn.tcgplayer.com/product/625684_400w.jpg'),
  ('Blister premium Rivalités Destinées (Flâmigator)', 'Scellé', 'Rivalités Destinées', 'https://tcgplayer-cdn.tcgplayer.com/product/625687_400w.jpg'),
  ('Blister premium Rivalités Destinées (Togekiss)', 'Scellé', 'Rivalités Destinées', 'https://tcgplayer-cdn.tcgplayer.com/product/625688_400w.jpg'),
  ('Blister premium Rivalités Destinées (Tritosor)', 'Scellé', 'Rivalités Destinées', 'https://tcgplayer-cdn.tcgplayer.com/product/628395_400w.jpg'),
  ('Blister premium Rivalités Destinées (Bérasca)', 'Scellé', 'Rivalités Destinées', 'https://tcgplayer-cdn.tcgplayer.com/product/628396_400w.jpg'),
  ('Blister Rivalités Destinées (Évoli)', 'Scellé', 'Rivalités Destinées', 'https://tcgplayer-cdn.tcgplayer.com/product/633105_400w.jpg'),
  ('Blister Rivalités Destinées (Zarude)', 'Scellé', 'Rivalités Destinées', 'https://tcgplayer-cdn.tcgplayer.com/product/633106_400w.jpg'),
  ('Display Kit Avant-Première Rivalités Destinées', 'Display', 'Rivalités Destinées', 'https://tcgplayer-cdn.tcgplayer.com/product/634383_400w.jpg'),
  ('Fun Pack Rivalités Destinées', 'Booster', 'Rivalités Destinées', 'https://tcgplayer-cdn.tcgplayer.com/product/650765_400w.jpg'),
  ('ETB Pokémon Center Aventures Ensemble', 'ETB', 'Aventures Ensemble', 'https://tcgplayer-cdn.tcgplayer.com/product/610929_400w.jpg'),
  ('ETB Aventures Ensemble', 'ETB', 'Aventures Ensemble', 'https://tcgplayer-cdn.tcgplayer.com/product/610930_400w.jpg'),
  ('Display Aventures Ensemble', 'Display', 'Aventures Ensemble', 'https://tcgplayer-cdn.tcgplayer.com/product/610931_400w.jpg'),
  ('Booster sleeved Aventures Ensemble', 'Booster', 'Aventures Ensemble', 'https://tcgplayer-cdn.tcgplayer.com/product/610934_400w.jpg'),
  ('Booster Aventures Ensemble', 'Booster', 'Aventures Ensemble', 'https://tcgplayer-cdn.tcgplayer.com/product/610935_400w.jpg'),
  ('Tripack Aventures Ensemble (Yanmega)', 'Scellé', 'Aventures Ensemble', 'https://tcgplayer-cdn.tcgplayer.com/product/610940_400w.jpg'),
  ('Tripack Aventures Ensemble (Baggaïd)', 'Scellé', 'Aventures Ensemble', 'https://tcgplayer-cdn.tcgplayer.com/product/610948_400w.jpg'),
  ('Blister Aventures Ensemble (Baggiguane)', 'Scellé', 'Aventures Ensemble', 'https://tcgplayer-cdn.tcgplayer.com/product/610949_400w.jpg'),
  ('Blister Aventures Ensemble (Yanma)', 'Scellé', 'Aventures Ensemble', 'https://tcgplayer-cdn.tcgplayer.com/product/610950_400w.jpg'),
  ('Blister premium Aventures Ensemble (Rhinastoc)', 'Scellé', 'Aventures Ensemble', 'https://tcgplayer-cdn.tcgplayer.com/product/610951_400w.jpg'),
  ('Blister premium Aventures Ensemble (Cliticlic)', 'Scellé', 'Aventures Ensemble', 'https://tcgplayer-cdn.tcgplayer.com/product/610952_400w.jpg'),
  ('Bundle Aventures Ensemble', 'Coffret', 'Aventures Ensemble', 'https://tcgplayer-cdn.tcgplayer.com/product/610953_400w.jpg'),
  ('Kit Avant-Première Aventures Ensemble', 'Coffret', 'Aventures Ensemble', 'https://tcgplayer-cdn.tcgplayer.com/product/610954_400w.jpg'),
  ('Display amélioré Aventures Ensemble', 'Display', 'Aventures Ensemble', 'https://tcgplayer-cdn.tcgplayer.com/product/623628_400w.jpg'),
  ('Blister Aventures Ensemble (Pondralugon)', 'Scellé', 'Aventures Ensemble', 'https://tcgplayer-cdn.tcgplayer.com/product/626562_400w.jpg'),
  ('Blister Aventures Ensemble (Melmetal)', 'Scellé', 'Aventures Ensemble', 'https://tcgplayer-cdn.tcgplayer.com/product/626630_400w.jpg'),
  ('Display Kit Avant-Première Aventures Ensemble', 'Display', 'Aventures Ensemble', 'https://tcgplayer-cdn.tcgplayer.com/product/629568_400w.jpg'),
  ('Fun Pack Aventures Ensemble', 'Booster', 'Aventures Ensemble', 'https://tcgplayer-cdn.tcgplayer.com/product/647762_400w.jpg'),
  ('Booster Évolutions Prismatiques', 'Booster', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/593294_400w.jpg'),
  ('ETB Pokémon Center Évolutions Prismatiques', 'ETB', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/593324_400w.jpg'),
  ('ETB Évolutions Prismatiques', 'ETB', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/593355_400w.jpg'),
  ('Coffret classeur Évolutions Prismatiques', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/593356_400w.jpg'),
  ('Coffret poster Évolutions Prismatiques', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/593359_400w.jpg'),
  ('Coffret stickers Évolutions Prismatiques (Nymphali)', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/593450_400w.jpg'),
  ('Coffret stickers Évolutions Prismatiques (Givrali)', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/593451_400w.jpg'),
  ('Coffret stickers Évolutions Prismatiques (Phyllali)', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/593453_400w.jpg'),
  ('Mini Tin Évolutions Prismatiques (Aquali)', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/593455_400w.jpg'),
  ('Mini Tin Évolutions Prismatiques (Voltali)', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/593456_400w.jpg'),
  ('Mini Tin Évolutions Prismatiques (Pyroli)', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/593457_400w.jpg'),
  ('Mini Tin Évolutions Prismatiques (Mentali)', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/593458_400w.jpg'),
  ('Mini Tin Évolutions Prismatiques (Noctali)', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/593459_400w.jpg'),
  ('Mini Tin Évolutions Prismatiques (Phyllali)', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/593460_400w.jpg'),
  ('Mini Tin Évolutions Prismatiques (Givrali)', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/593461_400w.jpg'),
  ('Mini Tin Évolutions Prismatiques (Nymphali)', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/593462_400w.jpg'),
  ('Display de Mini Tins Évolutions Prismatiques', 'Display', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/593463_400w.jpg'),
  ('Coffret Surprise Évolutions Prismatiques', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/593466_400w.jpg'),
  ('Bundle Évolutions Prismatiques', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/600518_400w.jpg'),
  ('Coffret spécial Accessory Pouch Évolutions Prismatiques', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/606881_400w.jpg'),
  ('Duopack Évolutions Prismatiques (Évoli)', 'Scellé', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/609716_400w.jpg'),
  ('Display de bundles Évolutions Prismatiques', 'Display', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/610317_400w.jpg'),
  ('Coffret Super-Premium Évolutions Prismatiques', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/622770_400w.jpg'),
  ('Coffret figurine premium Évolutions Prismatiques', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/650799_400w.jpg'),
  ('Bundle Surprise Box Bundle Évolutions Prismatiques', 'Coffret', 'Évolutions Prismatiques', 'https://tcgplayer-cdn.tcgplayer.com/product/678555_400w.jpg'),
  ('Kit Avant-Première Étincelles Déferlantes', 'Coffret', 'Étincelles Déferlantes', 'https://tcgplayer-cdn.tcgplayer.com/product/565599_400w.jpg'),
  ('Display Kit Avant-Première Étincelles Déferlantes', 'Display', 'Étincelles Déferlantes', 'https://tcgplayer-cdn.tcgplayer.com/product/565600_400w.jpg'),
  ('Booster sleeved Étincelles Déferlantes', 'Booster', 'Étincelles Déferlantes', 'https://tcgplayer-cdn.tcgplayer.com/product/565602_400w.jpg'),
  ('Booster Étincelles Déferlantes', 'Booster', 'Étincelles Déferlantes', 'https://tcgplayer-cdn.tcgplayer.com/product/565604_400w.jpg'),
  ('Display Étincelles Déferlantes', 'Display', 'Étincelles Déferlantes', 'https://tcgplayer-cdn.tcgplayer.com/product/565606_400w.jpg'),
  ('Bundle Étincelles Déferlantes', 'Coffret', 'Étincelles Déferlantes', 'https://tcgplayer-cdn.tcgplayer.com/product/565629_400w.jpg'),
  ('ETB Étincelles Déferlantes', 'ETB', 'Étincelles Déferlantes', 'https://tcgplayer-cdn.tcgplayer.com/product/565630_400w.jpg'),
  ('ETB Pokémon Center Étincelles Déferlantes', 'ETB', 'Étincelles Déferlantes', 'https://tcgplayer-cdn.tcgplayer.com/product/565632_400w.jpg'),
  ('Tripack Étincelles Déferlantes (Électhor)', 'Scellé', 'Étincelles Déferlantes', 'https://tcgplayer-cdn.tcgplayer.com/product/565634_400w.jpg'),
  ('Tripack Étincelles Déferlantes (Maraiste)', 'Scellé', 'Étincelles Déferlantes', 'https://tcgplayer-cdn.tcgplayer.com/product/565635_400w.jpg'),
  ('Blister Étincelles Déferlantes (Axoloto)', 'Scellé', 'Étincelles Déferlantes', 'https://tcgplayer-cdn.tcgplayer.com/product/565636_400w.jpg'),
  ('Blister Étincelles Déferlantes (Pachirisu)', 'Scellé', 'Étincelles Déferlantes', 'https://tcgplayer-cdn.tcgplayer.com/product/565637_400w.jpg'),
  ('Blister premium Étincelles Déferlantes (Alakazam)', 'Scellé', 'Étincelles Déferlantes', 'https://tcgplayer-cdn.tcgplayer.com/product/565638_400w.jpg'),
  ('Blister premium Étincelles Déferlantes (Lugulabre)', 'Scellé', 'Étincelles Déferlantes', 'https://tcgplayer-cdn.tcgplayer.com/product/565639_400w.jpg'),
  ('Blister Étincelles Déferlantes (Arcanin de Hisui)', 'Scellé', 'Étincelles Déferlantes', 'https://tcgplayer-cdn.tcgplayer.com/product/606613_400w.jpg'),
  ('Blister Étincelles Déferlantes (Théffroyable)', 'Scellé', 'Étincelles Déferlantes', 'https://tcgplayer-cdn.tcgplayer.com/product/606614_400w.jpg'),
  ('Fun Pack Étincelles Déferlantes', 'Booster', 'Étincelles Déferlantes', 'https://tcgplayer-cdn.tcgplayer.com/product/628641_400w.jpg'),
  ('Kit Avant-Première Couronne Stellaire', 'Coffret', 'Couronne Stellaire', 'https://tcgplayer-cdn.tcgplayer.com/product/557330_400w.jpg'),
  ('Booster Couronne Stellaire', 'Booster', 'Couronne Stellaire', 'https://tcgplayer-cdn.tcgplayer.com/product/557331_400w.jpg'),
  ('Tripack Couronne Stellaire (Latias)', 'Scellé', 'Couronne Stellaire', 'https://tcgplayer-cdn.tcgplayer.com/product/557334_400w.jpg'),
  ('Tripack Couronne Stellaire (Forgelina)', 'Scellé', 'Couronne Stellaire', 'https://tcgplayer-cdn.tcgplayer.com/product/557337_400w.jpg'),
  ('Blister Couronne Stellaire (Hypotrempe)', 'Scellé', 'Couronne Stellaire', 'https://tcgplayer-cdn.tcgplayer.com/product/557338_400w.jpg'),
  ('ETB Pokémon Center Couronne Stellaire', 'ETB', 'Couronne Stellaire', 'https://tcgplayer-cdn.tcgplayer.com/product/557340_400w.jpg'),
  ('Blister Couronne Stellaire (Porygon2)', 'Scellé', 'Couronne Stellaire', 'https://tcgplayer-cdn.tcgplayer.com/product/557341_400w.jpg'),
  ('Bundle Couronne Stellaire', 'Coffret', 'Couronne Stellaire', 'https://tcgplayer-cdn.tcgplayer.com/product/557345_400w.jpg'),
  ('ETB Couronne Stellaire', 'ETB', 'Couronne Stellaire', 'https://tcgplayer-cdn.tcgplayer.com/product/557350_400w.jpg'),
  ('Booster sleeved Couronne Stellaire', 'Booster', 'Couronne Stellaire', 'https://tcgplayer-cdn.tcgplayer.com/product/557352_400w.jpg'),
  ('Display Couronne Stellaire', 'Display', 'Couronne Stellaire', 'https://tcgplayer-cdn.tcgplayer.com/product/557354_400w.jpg'),
  ('Sleeved Booster Master Carton Couronne Stellaire', 'Scellé', 'Couronne Stellaire', 'https://tcgplayer-cdn.tcgplayer.com/product/559530_400w.jpg'),
  ('Blister premium Couronne Stellaire (Rugit-Lune)', 'Scellé', 'Couronne Stellaire', 'https://tcgplayer-cdn.tcgplayer.com/product/599942_400w.jpg'),
  ('Blister premium Couronne Stellaire (Épine-de-Fer)', 'Scellé', 'Couronne Stellaire', 'https://tcgplayer-cdn.tcgplayer.com/product/599943_400w.jpg'),
  ('Blister premium Couronne Stellaire (Miraidon)', 'Scellé', 'Couronne Stellaire', 'https://tcgplayer-cdn.tcgplayer.com/product/616947_400w.jpg'),
  ('Blister premium Couronne Stellaire (Koraidon)', 'Scellé', 'Couronne Stellaire', 'https://tcgplayer-cdn.tcgplayer.com/product/616948_400w.jpg'),
  ('Booster Fable Nébuleuse', 'Booster', 'Fable Nébuleuse', 'https://tcgplayer-cdn.tcgplayer.com/product/552997_400w.jpg'),
  ('ETB Pokémon Center Fable Nébuleuse', 'ETB', 'Fable Nébuleuse', 'https://tcgplayer-cdn.tcgplayer.com/product/552998_400w.jpg'),
  ('ETB Fable Nébuleuse', 'ETB', 'Fable Nébuleuse', 'https://tcgplayer-cdn.tcgplayer.com/product/552999_400w.jpg'),
  ('Coffret Scalpereur Illustration Fable Nébuleuse', 'Coffret', 'Fable Nébuleuse', 'https://tcgplayer-cdn.tcgplayer.com/product/553000_400w.jpg'),
  ('Coffret Hyporoi ex spécial Illustration Fable Nébuleuse', 'Coffret', 'Fable Nébuleuse', 'https://tcgplayer-cdn.tcgplayer.com/product/553001_400w.jpg'),
  ('Coffret Amphinobi ex spécial Illustration Fable Nébuleuse', 'Coffret', 'Fable Nébuleuse', 'https://tcgplayer-cdn.tcgplayer.com/product/553002_400w.jpg'),
  ('Tripack Fable Nébuleuse (Pêchaminus)', 'Scellé', 'Fable Nébuleuse', 'https://tcgplayer-cdn.tcgplayer.com/product/553007_400w.jpg'),
  ('Display de Mini Tins Fable Nébuleuse', 'Display', 'Fable Nébuleuse', 'https://tcgplayer-cdn.tcgplayer.com/product/553008_400w.jpg'),
  ('Mini Tin Fable Nébuleuse', 'Coffret', 'Fable Nébuleuse', 'https://tcgplayer-cdn.tcgplayer.com/product/553010_400w.jpg'),
  ('Bundle Fable Nébuleuse', 'Coffret', 'Fable Nébuleuse', 'https://tcgplayer-cdn.tcgplayer.com/product/553031_400w.jpg'),
  ('Display de bundles Fable Nébuleuse', 'Display', 'Fable Nébuleuse', null),
  ('Booster Mascarade Crépusculaire', 'Booster', 'Mascarade Crépusculaire', 'https://tcgplayer-cdn.tcgplayer.com/product/543843_400w.jpg'),
  ('ETB Pokémon Center Mascarade Crépusculaire', 'ETB', 'Mascarade Crépusculaire', 'https://tcgplayer-cdn.tcgplayer.com/product/543844_400w.jpg'),
  ('ETB Mascarade Crépusculaire', 'ETB', 'Mascarade Crépusculaire', 'https://tcgplayer-cdn.tcgplayer.com/product/543845_400w.jpg'),
  ('Display Mascarade Crépusculaire', 'Display', 'Mascarade Crépusculaire', 'https://tcgplayer-cdn.tcgplayer.com/product/543846_400w.jpg'),
  ('Bundle Mascarade Crépusculaire', 'Coffret', 'Mascarade Crépusculaire', 'https://tcgplayer-cdn.tcgplayer.com/product/543852_400w.jpg'),
  ('Booster sleeved Mascarade Crépusculaire', 'Booster', 'Mascarade Crépusculaire', 'https://tcgplayer-cdn.tcgplayer.com/product/544170_400w.jpg'),
  ('Tripack Mascarade Crépusculaire (Ronflex)', 'Scellé', 'Mascarade Crépusculaire', 'https://tcgplayer-cdn.tcgplayer.com/product/544171_400w.jpg'),
  ('Tripack Mascarade Crépusculaire (Vrombotor)', 'Scellé', 'Mascarade Crépusculaire', 'https://tcgplayer-cdn.tcgplayer.com/product/544172_400w.jpg'),
  ('Blister Mascarade Crépusculaire (Ymphect)', 'Scellé', 'Mascarade Crépusculaire', 'https://tcgplayer-cdn.tcgplayer.com/product/544177_400w.jpg'),
  ('Blister Mascarade Crépusculaire (Toxizap)', 'Scellé', 'Mascarade Crépusculaire', 'https://tcgplayer-cdn.tcgplayer.com/product/544179_400w.jpg'),
  ('Blister premium Mascarade Crépusculaire (Porygon)', 'Scellé', 'Mascarade Crépusculaire', 'https://tcgplayer-cdn.tcgplayer.com/product/544180_400w.jpg'),
  ('Blister premium Mascarade Crépusculaire (Hypotrempe)', 'Scellé', 'Mascarade Crépusculaire', 'https://tcgplayer-cdn.tcgplayer.com/product/544182_400w.jpg'),
  ('Kit Avant-Première Mascarade Crépusculaire', 'Coffret', 'Mascarade Crépusculaire', 'https://tcgplayer-cdn.tcgplayer.com/product/544386_400w.jpg'),
  ('Display Kit Avant-Première Mascarade Crépusculaire', 'Display', 'Mascarade Crépusculaire', 'https://tcgplayer-cdn.tcgplayer.com/product/549489_400w.jpg'),
  ('Fun Pack Mascarade Crépusculaire', 'Booster', 'Mascarade Crépusculaire', 'https://tcgplayer-cdn.tcgplayer.com/product/607501_400w.jpg'),
  ('Blister premium Mascarade Crépusculaire (Steelix)', 'Scellé', 'Mascarade Crépusculaire', 'https://tcgplayer-cdn.tcgplayer.com/product/617189_400w.jpg'),
  ('Blister premium Mascarade Crépusculaire (Gambex)', 'Scellé', 'Mascarade Crépusculaire', 'https://tcgplayer-cdn.tcgplayer.com/product/617190_400w.jpg'),
  ('Booster Forces Temporelles', 'Booster', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/532841_400w.jpg'),
  ('ETB Forces Temporelles (Serpente-Eau)', 'ETB', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/532845_400w.jpg'),
  ('ETB Forces Temporelles (Vert-de-Fer ex)', 'ETB', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/532848_400w.jpg'),
  ('ETB Pokémon Center Forces Temporelles (Vert-de-Fer)', 'ETB', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/532853_400w.jpg'),
  ('Display Forces Temporelles', 'Display', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/536225_400w.jpg'),
  ('Tripack Forces Temporelles (Motorizard)', 'Scellé', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/536227_400w.jpg'),
  ('Tripack Forces Temporelles (Mélo)', 'Scellé', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/536229_400w.jpg'),
  ('Blister Forces Temporelles (Carvanha)', 'Scellé', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/536284_400w.jpg'),
  ('Blister Forces Temporelles (Ampibidou)', 'Scellé', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/536594_400w.jpg'),
  ('Display Kit Avant-Première Forces Temporelles', 'Display', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/537409_400w.jpg'),
  ('Kit Avant-Première Forces Temporelles', 'Coffret', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/537411_400w.jpg'),
  ('ETB Pokémon Center Forces Temporelles (Serpente-Eau)', 'ETB', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/538775_400w.jpg'),
  ('Booster sleeved Forces Temporelles', 'Booster', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/538787_400w.jpg'),
  ('Bundle Forces Temporelles', 'Coffret', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/541017_400w.jpg'),
  ('Blister premium Forces Temporelles (Glaivodo)', 'Scellé', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/544679_400w.jpg'),
  ('Blister premium Forces Temporelles (Togekiss)', 'Scellé', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/544687_400w.jpg'),
  ('Fun Pack Forces Temporelles', 'Booster', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/607502_400w.jpg'),
  ('Blister Forces Temporelles (Scovilain)', 'Scellé', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/617011_400w.jpg'),
  ('Blister Forces Temporelles (Superdofin)', 'Scellé', 'Forces Temporelles', 'https://tcgplayer-cdn.tcgplayer.com/product/617012_400w.jpg'),
  ('Tripack Display Forces Temporelles', 'Scellé', 'Forces Temporelles', null),
  ('Booster Destinées de Paldea', 'Booster', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528038_400w.jpg'),
  ('ETB Pokémon Center Destinées de Paldea', 'ETB', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528039_400w.jpg'),
  ('ETB Destinées de Paldea', 'ETB', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528040_400w.jpg'),
  ('Coffret stickers Destinées de Paldea (Pâtachiot)', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528043_400w.jpg'),
  ('Coffret stickers Destinées de Paldea (Grondogue)', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528044_400w.jpg'),
  ('Coffret stickers Destinées de Paldea (Toutombe)', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528045_400w.jpg'),
  ('Display de Mini Tins Destinées de Paldea', 'Display', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528047_400w.jpg'),
  ('Mini Tin Destinées de Paldea (Olivini)', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528049_400w.jpg'),
  ('Mini Tin Destinées de Paldea (Flamenroule)', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528050_400w.jpg'),
  ('Mini Tin Destinées de Paldea (Famignol)', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528051_400w.jpg'),
  ('Mini Tin Destinées de Paldea (Forgerette)', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528052_400w.jpg'),
  ('Mini Tin Destinées de Paldea (Dofin)', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528055_400w.jpg'),
  ('Pokébox Destinées de Paldea (Dracaufeu ex)', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528056_400w.jpg'),
  ('Pokébox Destinées de Paldea (Fort-Ivoire ex)', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528057_400w.jpg'),
  ('Pokébox Destinées de Paldea (Roue-de-Fer ex)', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528058_400w.jpg'),
  ('Pokébox International Destinées de Paldea (Roue-de-Fer ex)', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528059_400w.jpg'),
  ('Pokébox International Destinées de Paldea (Fort-Ivoire ex)', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528060_400w.jpg'),
  ('Pokébox International Destinées de Paldea (Dracaufeu ex)', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528063_400w.jpg'),
  ('Coffret Premium Destinées de Paldea (Miascarade ex)', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528079_400w.jpg'),
  ('Coffret Premium Destinées de Paldea (Flâmigator ex)', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528080_400w.jpg'),
  ('Coffret Premium Destinées de Paldea (Palmaval ex)', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528082_400w.jpg'),
  ('Bundle Destinées de Paldea', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/528771_400w.jpg'),
  ('Display de bundles Destinées de Paldea', 'Display', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/530704_400w.jpg'),
  ('Coffret Premium Fort-Ivoire ex & Roue-de-Fer ex Destinées de Paldea', 'Coffret', 'Destinées de Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/665113_400w.jpg'),
  ('ETB Pokémon Center Faille Paradoxe (Garde-de-Fer)', 'ETB', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/512801_400w.jpg'),
  ('ETB Pokémon Center Faille Paradoxe (Rugit-Lune)', 'ETB', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/512809_400w.jpg'),
  ('ETB Faille Paradoxe (Garde-de-Fer)', 'ETB', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/512813_400w.jpg'),
  ('ETB Faille Paradoxe (Rugit-Lune)', 'ETB', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/512815_400w.jpg'),
  ('Bundle Faille Paradoxe', 'Coffret', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/512820_400w.jpg'),
  ('Display Faille Paradoxe', 'Display', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/512821_400w.jpg'),
  ('Booster Faille Paradoxe', 'Booster', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/512822_400w.jpg'),
  ('Tripack Faille Paradoxe (Cryodo)', 'Scellé', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/513433_400w.jpg'),
  ('Tripack Faille Paradoxe (Balbalèze)', 'Scellé', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/513434_400w.jpg'),
  ('Kit Avant-Première Faille Paradoxe', 'Coffret', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/514068_400w.jpg'),
  ('Display Kit Avant-Première Faille Paradoxe', 'Display', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/514069_400w.jpg'),
  ('Stade Avant-Première Faille Paradoxe', 'Coffret', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/514070_400w.jpg'),
  ('Blister Faille Paradoxe (Théffroi)', 'Scellé', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/514223_400w.jpg'),
  ('Blister Faille Paradoxe (Pomdepik)', 'Scellé', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/514224_400w.jpg'),
  ('Booster sleeved Faille Paradoxe', 'Booster', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/517210_400w.jpg'),
  ('Blister premium Faille Paradoxe (Trioxhydre)', 'Scellé', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/546605_400w.jpg'),
  ('Blister premium Faille Paradoxe (Forgelina)', 'Scellé', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/546606_400w.jpg'),
  ('Fun Pack Faille Paradoxe', 'Booster', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/607504_400w.jpg'),
  ('Blister Faille Paradoxe (Floréclat)', 'Scellé', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/625581_400w.jpg'),
  ('Blister Faille Paradoxe (Malvalame)', 'Scellé', 'Faille Paradoxe', 'https://tcgplayer-cdn.tcgplayer.com/product/625582_400w.jpg'),
  ('Mon premier combat (Pikachu & Bulbizarre)', 'Scellé', 'Mon premier combat', 'https://tcgplayer-cdn.tcgplayer.com/product/520781_400w.jpg'),
  ('Mon premier combat (Salamèche & Carapuce)', 'Scellé', 'Mon premier combat', 'https://tcgplayer-cdn.tcgplayer.com/product/520782_400w.jpg'),
  ('ETB Pokémon Center Pokémon 151', 'ETB', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/501999_400w.jpg'),
  ('Bundle Pokémon 151', 'Coffret', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/502000_400w.jpg'),
  ('Coffret poster Pokémon 151', 'Coffret', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/502001_400w.jpg'),
  ('Coffret classeur Pokémon 151', 'Coffret', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/502004_400w.jpg'),
  ('Coffret Ultra-Premium Pokémon 151', 'Coffret', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/502005_400w.jpg'),
  ('Coffret Alakazam ex Pokémon 151', 'Coffret', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/502006_400w.jpg'),
  ('Coffret Électhor ex Pokémon 151', 'Coffret', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/502007_400w.jpg'),
  ('Display de Mini Tins Pokémon 151', 'Display', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/502008_400w.jpg'),
  ('ETB Pokémon 151', 'ETB', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/503313_400w.jpg'),
  ('Booster Pokémon 151', 'Booster', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/504467_400w.jpg'),
  ('Display de bundles Pokémon 151', 'Display', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/513405_400w.jpg'),
  ('Mini Tin Pokémon 151 (Arcanin & Amonita)', 'Coffret', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/522699_400w.jpg'),
  ('Mini Tin Pokémon 151 (Dracolosse & Rafflesia)', 'Coffret', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/522700_400w.jpg'),
  ('Mini Tin Pokémon 151 (Élektek & Magnemites)', 'Coffret', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/522701_400w.jpg'),
  ('Mini Tin Pokémon 151 (Ectoplasma & Ptitard)', 'Coffret', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/522702_400w.jpg'),
  ('Mini Tin Pokémon 151 (Kicklee & Kadabra)', 'Coffret', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/522703_400w.jpg'),
  ('Mini Tin Pokémon 151 (Mackogneur & Osselait)', 'Coffret', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/522704_400w.jpg'),
  ('Mini Tin Pokémon 151 (Magnéton & Abo)', 'Coffret', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/522705_400w.jpg'),
  ('Mini Tin Pokémon 151 (Tygnon & Miaouss)', 'Coffret', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/522706_400w.jpg'),
  ('Mini Tin Pokémon 151 (Smogogo & Insécateur)', 'Coffret', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/522707_400w.jpg'),
  ('Mini Tin Pokémon 151 (Ramoloss & Sabelette)', 'Coffret', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/522708_400w.jpg'),
  ('Coffret Premium Blooming Waters Pokémon 151', 'Coffret', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/609597_400w.jpg'),
  ('Sam''s Club Pokémon 151', 'Scellé', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/662302_400w.jpg'),
  ('Costco Électhor ex & Alakazam ex Bundle Pokémon 151', 'Scellé', 'Pokémon 151', 'https://tcgplayer-cdn.tcgplayer.com/product/692583_400w.jpg'),
  ('Booster Flammes Obsidiennes', 'Booster', 'Flammes Obsidiennes', 'https://tcgplayer-cdn.tcgplayer.com/product/501256_400w.jpg'),
  ('Display Flammes Obsidiennes', 'Display', 'Flammes Obsidiennes', 'https://tcgplayer-cdn.tcgplayer.com/product/501257_400w.jpg'),
  ('Tripack Flammes Obsidiennes (Évoli)', 'Scellé', 'Flammes Obsidiennes', 'https://tcgplayer-cdn.tcgplayer.com/product/501259_400w.jpg'),
  ('Tripack Flammes Obsidiennes (Tomberro)', 'Scellé', 'Flammes Obsidiennes', 'https://tcgplayer-cdn.tcgplayer.com/product/501260_400w.jpg'),
  ('Blister Flammes Obsidiennes (Pohm)', 'Scellé', 'Flammes Obsidiennes', 'https://tcgplayer-cdn.tcgplayer.com/product/501262_400w.jpg'),
  ('Bundle Flammes Obsidiennes', 'Coffret', 'Flammes Obsidiennes', 'https://tcgplayer-cdn.tcgplayer.com/product/501263_400w.jpg'),
  ('ETB Flammes Obsidiennes', 'ETB', 'Flammes Obsidiennes', 'https://tcgplayer-cdn.tcgplayer.com/product/501264_400w.jpg'),
  ('ETB Pokémon Center Flammes Obsidiennes', 'ETB', 'Flammes Obsidiennes', 'https://tcgplayer-cdn.tcgplayer.com/product/501266_400w.jpg'),
  ('Stade Avant-Première Flammes Obsidiennes', 'Coffret', 'Flammes Obsidiennes', 'https://tcgplayer-cdn.tcgplayer.com/product/501267_400w.jpg'),
  ('Kit Avant-Première Flammes Obsidiennes', 'Coffret', 'Flammes Obsidiennes', 'https://tcgplayer-cdn.tcgplayer.com/product/501268_400w.jpg'),
  ('Blister Flammes Obsidiennes (Axoloto de Paldea)', 'Scellé', 'Flammes Obsidiennes', 'https://tcgplayer-cdn.tcgplayer.com/product/512047_400w.jpg'),
  ('Display Kit Avant-Première Flammes Obsidiennes', 'Display', 'Flammes Obsidiennes', null),
  ('Booster sleeved Flammes Obsidiennes', 'Booster', 'Flammes Obsidiennes', 'https://tcgplayer-cdn.tcgplayer.com/product/534087_400w.jpg'),
  ('Blister Flammes Obsidiennes (Courrousinge)', 'Scellé', 'Flammes Obsidiennes', 'https://tcgplayer-cdn.tcgplayer.com/product/557084_400w.jpg'),
  ('Blister Flammes Obsidiennes (Scalpereur)', 'Scellé', 'Flammes Obsidiennes', 'https://tcgplayer-cdn.tcgplayer.com/product/557085_400w.jpg'),
  ('Blister Flammes Obsidiennes (Tomberro)', 'Scellé', 'Flammes Obsidiennes', 'https://tcgplayer-cdn.tcgplayer.com/product/557086_400w.jpg'),
  ('Blister Flammes Obsidiennes (Vrombotor)', 'Scellé', 'Flammes Obsidiennes', 'https://tcgplayer-cdn.tcgplayer.com/product/557087_400w.jpg'),
  ('Fun Pack Flammes Obsidiennes', 'Booster', 'Flammes Obsidiennes', 'https://tcgplayer-cdn.tcgplayer.com/product/734558_400w.jpg'),
  ('ETB Pokémon Center Évolutions à Paldea', 'ETB', 'Évolutions à Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/493973_400w.jpg'),
  ('ETB Évolutions à Paldea', 'ETB', 'Évolutions à Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/493974_400w.jpg'),
  ('Display Évolutions à Paldea', 'Display', 'Évolutions à Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/493975_400w.jpg'),
  ('Booster Évolutions à Paldea', 'Booster', 'Évolutions à Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/493976_400w.jpg'),
  ('Tripack Évolutions à Paldea (Forgerette)', 'Scellé', 'Évolutions à Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/493997_400w.jpg'),
  ('Tripack Évolutions à Paldea (Vrombi)', 'Scellé', 'Évolutions à Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/493998_400w.jpg'),
  ('Blister Évolutions à Paldea (Olivini)', 'Scellé', 'Évolutions à Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/493999_400w.jpg'),
  ('Blister Évolutions à Paldea (Caninos)', 'Scellé', 'Évolutions à Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/494001_400w.jpg'),
  ('Bundle Évolutions à Paldea', 'Coffret', 'Évolutions à Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/496914_400w.jpg'),
  ('Booster sleeved Évolutions à Paldea', 'Booster', 'Évolutions à Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/496927_400w.jpg'),
  ('Kit Avant-Première Évolutions à Paldea', 'Coffret', 'Évolutions à Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/496929_400w.jpg'),
  ('Display Kit Avant-Première Évolutions à Paldea', 'Display', 'Évolutions à Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/496931_400w.jpg'),
  ('Stade Avant-Première Évolutions à Paldea', 'Coffret', 'Évolutions à Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/496935_400w.jpg'),
  ('Fun Pack Évolutions à Paldea', 'Booster', 'Évolutions à Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/530106_400w.jpg'),
  ('Blister Évolutions à Paldea (Dondonzo)', 'Scellé', 'Évolutions à Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/617015_400w.jpg'),
  ('Blister Évolutions à Paldea (Carmadura)', 'Scellé', 'Évolutions à Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/618829_400w.jpg'),
  ('Blister premium Évolutions à Paldea (Pohmarmotte)', 'Scellé', 'Évolutions à Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/622967_400w.jpg'),
  ('Blister premium Évolutions à Paldea (Arboliva)', 'Scellé', 'Évolutions à Paldea', 'https://tcgplayer-cdn.tcgplayer.com/product/622968_400w.jpg'),
  ('Booster Écarlate et Violet', 'Booster', 'Écarlate et Violet', 'https://tcgplayer-cdn.tcgplayer.com/product/476451_400w.jpg'),
  ('Display Écarlate et Violet', 'Display', 'Écarlate et Violet', 'https://tcgplayer-cdn.tcgplayer.com/product/476452_400w.jpg'),
  ('Kit Avant-Première Écarlate et Violet', 'Coffret', 'Écarlate et Violet', 'https://tcgplayer-cdn.tcgplayer.com/product/478253_400w.jpg'),
  ('Display Kit Avant-Première Écarlate et Violet', 'Display', 'Écarlate et Violet', 'https://tcgplayer-cdn.tcgplayer.com/product/478254_400w.jpg'),
  ('Stade Avant-Première Écarlate et Violet', 'Coffret', 'Écarlate et Violet', 'https://tcgplayer-cdn.tcgplayer.com/product/478257_400w.jpg'),
  ('Bundle Écarlate et Violet', 'Coffret', 'Écarlate et Violet', 'https://tcgplayer-cdn.tcgplayer.com/product/478258_400w.jpg'),
  ('Booster sleeved Écarlate et Violet', 'Booster', 'Écarlate et Violet', 'https://tcgplayer-cdn.tcgplayer.com/product/478273_400w.jpg'),
  ('ETB Écarlate et Violet (Koraidon)', 'ETB', 'Écarlate et Violet', 'https://tcgplayer-cdn.tcgplayer.com/product/478335_400w.jpg'),
  ('ETB Écarlate et Violet (Miraidon)', 'ETB', 'Écarlate et Violet', 'https://tcgplayer-cdn.tcgplayer.com/product/478336_400w.jpg'),
  ('ETB Pokémon Center Écarlate et Violet (Miraidon)', 'ETB', 'Écarlate et Violet', 'https://tcgplayer-cdn.tcgplayer.com/product/478756_400w.jpg'),
  ('ETB Pokémon Center Écarlate et Violet (Koraidon)', 'ETB', 'Écarlate et Violet', 'https://tcgplayer-cdn.tcgplayer.com/product/478758_400w.jpg'),
  ('Tripack Écarlate et Violet (Arcanin)', 'Scellé', 'Écarlate et Violet', 'https://tcgplayer-cdn.tcgplayer.com/product/478761_400w.jpg'),
  ('Tripack Écarlate et Violet (Oyacata)', 'Scellé', 'Écarlate et Violet', 'https://tcgplayer-cdn.tcgplayer.com/product/478762_400w.jpg'),
  ('Blister Écarlate et Violet (Filentrappe)', 'Scellé', 'Écarlate et Violet', 'https://tcgplayer-cdn.tcgplayer.com/product/478765_400w.jpg'),
  ('Blister Écarlate et Violet (Cléopsytra)', 'Scellé', 'Écarlate et Violet', 'https://tcgplayer-cdn.tcgplayer.com/product/478766_400w.jpg'),
  ('Blister premium Écarlate et Violet (Ectoplasma)', 'Scellé', 'Écarlate et Violet', 'https://tcgplayer-cdn.tcgplayer.com/product/479328_400w.jpg'),
  ('Blister premium Écarlate et Violet (Mackogneur)', 'Scellé', 'Écarlate et Violet', 'https://tcgplayer-cdn.tcgplayer.com/product/479330_400w.jpg'),
  ('Blister premium Écarlate et Violet (Arcanin de Hisui)', 'Scellé', 'Écarlate et Violet', null),
  ('Blister premium Écarlate et Violet (Zoroark de Hisui)', 'Scellé', 'Écarlate et Violet', null),
  ('Fun Pack Écarlate et Violet', 'Booster', 'Écarlate et Violet', 'https://tcgplayer-cdn.tcgplayer.com/product/530121_400w.jpg'),
  ('Booster Zénith Suprême', 'Booster', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/453466_400w.jpg'),
  ('Coffret Zénith Suprême (Regieleki V)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/453467_400w.jpg'),
  ('Coffret Zénith Suprême (Regidrago V)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/453468_400w.jpg'),
  ('ETB Zénith Suprême', 'ETB', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/453470_400w.jpg'),
  ('Mini Tin Zénith Suprême (Marnie & Morpeko)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/453488_400w.jpg'),
  ('Mini Tin Zénith Suprême (Leon & Dracaufeu)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/453489_400w.jpg'),
  ('Mini Tin Zénith Suprême (Hop & Moumouton)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/453490_400w.jpg'),
  ('Mini Tin Zénith Suprême (Bede & Bibichut)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/453491_400w.jpg'),
  ('Mini Tin Zénith Suprême (Sonia & Voltoutou)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/453492_400w.jpg'),
  ('Display de Mini Tins Zénith Suprême', 'Display', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/453493_400w.jpg'),
  ('ETB Plus Pokémon Center Zénith Suprême', 'ETB', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/454246_400w.jpg'),
  ('Coffret spécial Pikachu VMAX Zénith Suprême', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/454452_400w.jpg'),
  ('Coffret pin''s Zénith Suprême (Pyrobut)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/475617_400w.jpg'),
  ('Coffret pin''s Zénith Suprême (Lézargus)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/475618_400w.jpg'),
  ('Coffret pin''s Zénith Suprême (Gorythmic)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/475619_400w.jpg'),
  ('Pokébox Zénith Suprême (Artikodin de Galar)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/475628_400w.jpg'),
  ('Pokébox Zénith Suprême (Sulfura de Galar)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/475629_400w.jpg'),
  ('Pokébox Zénith Suprême (Électhor de Galar)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/475630_400w.jpg'),
  ('Pokébox Zénith Suprême (version internationale, Artikodin de Galar)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/475631_400w.jpg'),
  ('Pokébox Zénith Suprême (version internationale, Sulfura de Galar)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/475632_400w.jpg'),
  ('Pokébox Zénith Suprême (version internationale, Électhor de Galar)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/475633_400w.jpg'),
  ('Coffret Premium Morpeko V-UNION Playmat Zénith Suprême', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/475644_400w.jpg'),
  ('Coffret figurine premium Zénith Suprême (chromatique Zamazenta)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/475646_400w.jpg'),
  ('Coffret figurine premium Zénith Suprême (chromatique Zacian)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/475647_400w.jpg'),
  ('Coffret spécial Zénith Suprême (Zarbi V & Lugia V)', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/505916_400w.jpg'),
  ('Coffret Morpeko V-UNION Premium Treasures Zénith Suprême', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/516939_400w.jpg'),
  ('Bundle Zénith Suprême', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/527562_400w.jpg'),
  ('Coffret Premium Pikachu VMAX Zénith Suprême', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/527796_400w.jpg'),
  ('Coffret Premium Sea & Sky Zénith Suprême', 'Coffret', 'Zénith Suprême', 'https://tcgplayer-cdn.tcgplayer.com/product/563307_400w.jpg'),
  ('Booster Tempête Argentée', 'Booster', 'Tempête Argentée', 'https://tcgplayer-cdn.tcgplayer.com/product/283388_400w.jpg'),
  ('Display Tempête Argentée', 'Display', 'Tempête Argentée', 'https://tcgplayer-cdn.tcgplayer.com/product/283389_400w.jpg'),
  ('Tripack Tempête Argentée (Togetic)', 'Scellé', 'Tempête Argentée', 'https://tcgplayer-cdn.tcgplayer.com/product/283393_400w.jpg'),
  ('Tripack Tempête Argentée (Manaphy)', 'Scellé', 'Tempête Argentée', 'https://tcgplayer-cdn.tcgplayer.com/product/283394_400w.jpg'),
  ('Bundle Tempête Argentée', 'Coffret', 'Tempête Argentée', 'https://tcgplayer-cdn.tcgplayer.com/product/283396_400w.jpg'),
  ('Booster sleeved Tempête Argentée', 'Booster', 'Tempête Argentée', 'https://tcgplayer-cdn.tcgplayer.com/product/283397_400w.jpg'),
  ('ETB Tempête Argentée', 'ETB', 'Tempête Argentée', 'https://tcgplayer-cdn.tcgplayer.com/product/283401_400w.jpg'),
  ('Coffre du dresseur Fall 2022 Tempête Argentée', 'Coffret', 'Tempête Argentée', 'https://tcgplayer-cdn.tcgplayer.com/product/284930_400w.jpg'),
  ('Stade Avant-Première Tempête Argentée', 'Coffret', 'Tempête Argentée', 'https://tcgplayer-cdn.tcgplayer.com/product/285042_400w.jpg'),
  ('Display Kit Avant-Première Tempête Argentée', 'Display', 'Tempête Argentée', 'https://tcgplayer-cdn.tcgplayer.com/product/285775_400w.jpg'),
  ('Kit Avant-Première Tempête Argentée', 'Coffret', 'Tempête Argentée', 'https://tcgplayer-cdn.tcgplayer.com/product/285776_400w.jpg'),
  ('Blister Tempête Argentée (Bargantua)', 'Scellé', 'Tempête Argentée', 'https://tcgplayer-cdn.tcgplayer.com/product/285780_400w.jpg'),
  ('Blister Tempête Argentée (Kranidos)', 'Scellé', 'Tempête Argentée', 'https://tcgplayer-cdn.tcgplayer.com/product/285781_400w.jpg'),
  ('Blister premium Tempête Argentée (Magnézone)', 'Scellé', 'Tempête Argentée', 'https://tcgplayer-cdn.tcgplayer.com/product/285783_400w.jpg'),
  ('Blister premium Tempête Argentée (Gallame)', 'Scellé', 'Tempête Argentée', 'https://tcgplayer-cdn.tcgplayer.com/product/285784_400w.jpg'),
  ('ETB Pokémon Center Tempête Argentée', 'ETB', 'Tempête Argentée', 'https://tcgplayer-cdn.tcgplayer.com/product/285860_400w.jpg'),
  ('Blister premium Tempête Argentée (Farfurex de Hisui)', 'Scellé', 'Tempête Argentée', null),
  ('Blister premium Tempête Argentée (Fragilady de Hisui)', 'Scellé', 'Tempête Argentée', null),
  ('Display Origine Perdue', 'Display', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/277324_400w.jpg'),
  ('Booster Origine Perdue', 'Booster', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/277325_400w.jpg'),
  ('Booster sleeved Origine Perdue', 'Booster', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/277326_400w.jpg'),
  ('Blister Origine Perdue (Cradopaud)', 'Scellé', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/277327_400w.jpg'),
  ('Blister Origine Perdue (Flambino)', 'Scellé', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/277328_400w.jpg'),
  ('Tripack Origine Perdue (Regigigas)', 'Scellé', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/277329_400w.jpg'),
  ('Tripack Origine Perdue (Dimoret)', 'Scellé', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/277330_400w.jpg'),
  ('Blister premium Origine Perdue (Simiabraz)', 'Scellé', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/277331_400w.jpg'),
  ('Blister premium Origine Perdue (Torterra)', 'Scellé', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/277334_400w.jpg'),
  ('ETB Origine Perdue', 'ETB', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/277335_400w.jpg'),
  ('ETB Pokémon Center Origine Perdue', 'ETB', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/277336_400w.jpg'),
  ('Kit Avant-Première Origine Perdue', 'Coffret', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/277345_400w.jpg'),
  ('Stade Avant-Première Origine Perdue', 'Coffret', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/277346_400w.jpg'),
  ('Display Kit Avant-Première Origine Perdue', 'Display', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/278795_400w.jpg'),
  ('Bundle Origine Perdue', 'Coffret', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/278819_400w.jpg'),
  ('Coffret Premium Origin Forme Dialga VSTAR Origine Perdue', 'Coffret', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/282000_400w.jpg'),
  ('Coffret Premium Origin Forme Palkia VSTAR Origine Perdue', 'Coffret', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/282001_400w.jpg'),
  ('Coffret Ultra-Premium Dracaufeu Origine Perdue', 'Coffret', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/282401_400w.jpg'),
  ('Coffret Premium Zoroark de Hisui VSTAR Origine Perdue', 'Coffret', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/282402_400w.jpg'),
  ('Pokébox Stacking : Fighting Origine Perdue', 'Coffret', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/282403_400w.jpg'),
  ('Pokébox Stacking : Fire Origine Perdue', 'Coffret', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/282404_400w.jpg'),
  ('Pokébox Stacking : Darkness Origine Perdue', 'Coffret', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/282405_400w.jpg'),
  ('Pokébox Stacking s: Fighting-Fire-Darkness Display Origine Perdue', 'Coffret', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/282407_400w.jpg'),
  ('Coffret Premium Arceus VSTAR Origine Perdue', 'Coffret', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/283325_400w.jpg'),
  ('Coffret Ultra-Premium Arceus VSTAR Origine Perdue', 'Coffret', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/285674_400w.jpg'),
  ('Coffret Premium Zoroark de Hisui VSTAR Origine Perdue (version internationale)', 'Coffret', 'Origine Perdue', 'https://tcgplayer-cdn.tcgplayer.com/product/637417_400w.jpg'),
  ('ETB Pokémon GO', 'ETB', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270708_400w.jpg'),
  ('ETB Plus Pokémon Center Pokémon GO', 'ETB', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270709_400w.jpg'),
  ('Deck de combat V Pokémon GO (Mewtwo V)', 'Scellé', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270710_400w.jpg'),
  ('Deck de combat V Pokémon GO (Melmetal V)', 'Scellé', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270711_400w.jpg'),
  ('Deck de combat V Bundle Pokémon GO (Mewtwo V/Melmetal V)', 'Scellé', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270712_400w.jpg'),
  ('Coffret spécial Team Instinct Pokémon GO', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270713_400w.jpg'),
  ('Coffret spécial Team Mystic Pokémon GO', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270714_400w.jpg'),
  ('Coffret spécial Team Valor Pokémon GO', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270715_400w.jpg'),
  ('Coffret Pokémon GO (Noadkoko d''Alola V)', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270716_400w.jpg'),
  ('Coffret Premium Pokémon GO (Radiant Évoli)', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270717_400w.jpg'),
  ('Pokébox Pokémon GO (Leuphorie)', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270725_400w.jpg'),
  ('Pokébox Pokémon GO (Pikachu)', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270726_400w.jpg'),
  ('Pokébox Pokémon GO (Ronflex)', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270727_400w.jpg'),
  ('Mini Tin Pokémon GO (Magicarpe)', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270728_400w.jpg'),
  ('Mini Tin Pokémon GO (Leuphorie)', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270729_400w.jpg'),
  ('Mini Tin Pokémon GO (Pikachu)', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270730_400w.jpg'),
  ('Mini Tin Pokémon GO (Évoli)', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270731_400w.jpg'),
  ('Mini Tin Pokémon GO (Ronflex)', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270732_400w.jpg'),
  ('Pokébox Poké Ball - Great Ball Pokémon GO', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270733_400w.jpg'),
  ('Pokébox Poké Ball - Poké Ball Pokémon GO', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270734_400w.jpg'),
  ('Pokébox Poké Ball - Ultra Ball Pokémon GO', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/270735_400w.jpg'),
  ('Pokébox Poké Ball Display Pokémon GO', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/271511_400w.jpg'),
  ('Display de Mini Tins Pokémon GO', 'Display', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/271512_400w.jpg'),
  ('Booster Pokémon GO', 'Booster', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/274421_400w.jpg'),
  ('Coffret pin''s Pokémon GO (Bulbizarre)', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/275825_400w.jpg'),
  ('Coffret pin''s Pokémon GO (Salamèche)', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/275826_400w.jpg'),
  ('Coffret pin''s Pokémon GO (Carapuce)', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/275827_400w.jpg'),
  ('Coffret Premier Deck Holder Pokémon GO (Dracolosse VSTAR)', 'Coffret', 'Pokémon GO', 'https://tcgplayer-cdn.tcgplayer.com/product/275842_400w.jpg'),
  ('Stade Avant-Première Astres Radieux', 'Coffret', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/265515_400w.jpg'),
  ('Display Astres Radieux', 'Display', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/265519_400w.jpg'),
  ('Booster Astres Radieux', 'Booster', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/265521_400w.jpg'),
  ('Blister Astres Radieux (Toxizap)', 'Scellé', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/265522_400w.jpg'),
  ('Blister Astres Radieux (Plumeline)', 'Scellé', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/265523_400w.jpg'),
  ('Tripack Astres Radieux (Évoli)', 'Scellé', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/265524_400w.jpg'),
  ('Tripack Astres Radieux (Nymphali)', 'Scellé', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/265525_400w.jpg'),
  ('Booster sleeved Astres Radieux', 'Booster', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/265526_400w.jpg'),
  ('ETB Astres Radieux', 'ETB', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/265527_400w.jpg'),
  ('ETB Pokémon Center Astres Radieux', 'ETB', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/265528_400w.jpg'),
  ('Kit Avant-Première Astres Radieux', 'Coffret', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/265529_400w.jpg'),
  ('Display Kit Avant-Première Astres Radieux', 'Display', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/272137_400w.jpg'),
  ('Coffret Premium Heavy Hitters Astres Radieux', 'Coffret', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/279598_400w.jpg'),
  ('Blister premium Astres Radieux (Laggron)', 'Scellé', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/489339_400w.jpg'),
  ('Blister premium Astres Radieux (Aligatueur)', 'Scellé', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/489340_400w.jpg'),
  ('Blister premium Astres Radieux (Steelix)', 'Scellé', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/489341_400w.jpg'),
  ('Blister premium Astres Radieux (Melmetal)', 'Scellé', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/489342_400w.jpg'),
  ('Fun Pack Astres Radieux', 'Booster', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/509895_400w.jpg'),
  ('Tripack Astres Radieux', 'Scellé', 'Astres Radieux', 'https://tcgplayer-cdn.tcgplayer.com/product/523959_400w.jpg'),
  ('Booster Stars Étincelantes', 'Booster', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/256124_400w.jpg'),
  ('Booster sleeved Stars Étincelantes', 'Booster', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/256125_400w.jpg'),
  ('Blister Stars Étincelantes (Pomdrapi)', 'Scellé', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/256128_400w.jpg'),
  ('Blister Stars Étincelantes (Évoli)', 'Scellé', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/256129_400w.jpg'),
  ('Tripack Stars Étincelantes (Phyllali)', 'Scellé', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/256130_400w.jpg'),
  ('Tripack Stars Étincelantes (Givrali)', 'Scellé', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/256132_400w.jpg'),
  ('Kit Avant-Première Stars Étincelantes', 'Coffret', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/256137_400w.jpg'),
  ('ETB Stars Étincelantes', 'ETB', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/256138_400w.jpg'),
  ('Stade Avant-Première Stars Étincelantes', 'Coffret', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/256139_400w.jpg'),
  ('ETB Pokémon Center Stars Étincelantes', 'ETB', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/256140_400w.jpg'),
  ('Display Stars Étincelantes', 'Display', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/256141_400w.jpg'),
  ('Blister premium Stars Étincelantes (Drattak)', 'Scellé', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/256142_400w.jpg'),
  ('Blister premium Stars Étincelantes (Trioxhydre)', 'Scellé', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/256143_400w.jpg'),
  ('Display Kit Avant-Première Stars Étincelantes', 'Display', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/256144_400w.jpg'),
  ('Coffret spécial Givrali VSTAR Stars Étincelantes', 'Coffret', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/256146_400w.jpg'),
  ('Coffret spécial Phyllali VSTAR Stars Étincelantes', 'Coffret', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/256147_400w.jpg'),
  ('Coffret figurine Arceus V Stars Étincelantes', 'Coffret', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/265251_400w.jpg'),
  ('Fun Pack Stars Étincelantes', 'Booster', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/509881_400w.jpg'),
  ('Blister premium Stars Étincelantes (Zoroark)', 'Scellé', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/684658_400w.jpg'),
  ('Blister premium Stars Étincelantes (Raichu)', 'Scellé', 'Stars Étincelantes', 'https://tcgplayer-cdn.tcgplayer.com/product/722192_400w.jpg'),
  ('Coffret Dracolosse V Poing de Fusion', 'Coffret', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/245876_400w.jpg'),
  ('Booster Poing de Fusion', 'Booster', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/247646_400w.jpg'),
  ('Display Poing de Fusion', 'Display', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/247654_400w.jpg'),
  ('Booster sleeved Poing de Fusion', 'Booster', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/247656_400w.jpg'),
  ('Kit Avant-Première Poing de Fusion', 'Coffret', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/247659_400w.jpg'),
  ('Display Kit Avant-Première Poing de Fusion', 'Display', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/247660_400w.jpg'),
  ('Stade Avant-Première Poing de Fusion', 'Coffret', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/247666_400w.jpg'),
  ('Tripack Poing de Fusion (Évoli)', 'Scellé', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/247667_400w.jpg'),
  ('Tripack Poing de Fusion (Mentali)', 'Scellé', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/247668_400w.jpg'),
  ('Blister Poing de Fusion (Gruikui)', 'Scellé', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/247669_400w.jpg'),
  ('Blister Poing de Fusion (Zébibron)', 'Scellé', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/247670_400w.jpg'),
  ('ETB Poing de Fusion', 'ETB', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/247671_400w.jpg'),
  ('ETB Pokémon Center Poing de Fusion', 'ETB', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/247673_400w.jpg'),
  ('Blister premium Poing de Fusion (Pyrobut)', 'Scellé', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/247675_400w.jpg'),
  ('Blister premium Poing de Fusion (Gorythmic)', 'Scellé', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/247676_400w.jpg'),
  ('Coffret Hoopa V Poing de Fusion', 'Coffret', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/247817_400w.jpg'),
  ('Coffret Premium Rapid Strike Shifours VMAX Poing de Fusion', 'Coffret', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/253454_400w.jpg'),
  ('Coffret Premium Single Strike Shifours VMAX Poing de Fusion', 'Coffret', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/253455_400w.jpg'),
  ('Duopack Unova Poing de Fusion (Forces of Nature Trio)', 'Scellé', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/263545_400w.jpg'),
  ('Coffret Électrode de Hisui V Poing de Fusion', 'Coffret', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/282721_400w.jpg'),
  ('Deck de combat Poing de Fusion (Mew VMAX)', 'Scellé', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/283599_400w.jpg'),
  ('Fun Pack Poing de Fusion', 'Booster', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/509886_400w.jpg'),
  ('Tripack Poing de Fusion', 'Scellé', 'Poing de Fusion', 'https://tcgplayer-cdn.tcgplayer.com/product/635742_400w.jpg'),
  ('Coffret Célébrations (Lanssorien Prime)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/242807_400w.jpg'),
  ('Coffret Célébrations (Lance''s Dracaufeu V)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/242808_400w.jpg'),
  ('Coffret Célébrations (Dark Nymphali V)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/242809_400w.jpg'),
  ('Coffret pin''s Deluxe Célébrations (Zacian LV. X)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/242810_400w.jpg'),
  ('ETB Célébrations', 'ETB', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/242811_400w.jpg'),
  ('Display de Mini Tins Célébrations', 'Display', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/242812_400w.jpg'),
  ('Mini Tin Célébrations (Kanto)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/242813_400w.jpg'),
  ('Mini Tin Célébrations (Johto)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/242814_400w.jpg'),
  ('Mini Tin Célébrations (Hoenn)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/242815_400w.jpg'),
  ('Mini Tin Célébrations (Sinnoh)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/242816_400w.jpg'),
  ('Mini Tin Célébrations (Unova)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/242817_400w.jpg'),
  ('Mini Tin Célébrations (Kalos)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/242818_400w.jpg'),
  ('Mini Tin Célébrations (Alola)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/242819_400w.jpg'),
  ('Mini Tin Célébrations (Galar)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/242820_400w.jpg'),
  ('Coffret Célébrations (Pikachu V-UNION)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/244726_400w.jpg'),
  ('Coffre du dresseur Célébrations', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/244727_400w.jpg'),
  ('Coffret figurine premium Célébrations (Pikachu VMAX)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/245139_400w.jpg'),
  ('Coffret Ultra-Premium Célébrations', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/245140_400w.jpg'),
  ('Coffret spécial V Memories Célébrations', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/247470_400w.jpg'),
  ('Booster Célébrations', 'Booster', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/248577_400w.jpg'),
  ('ETB Pokémon Center Célébrations', 'ETB', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/251199_400w.jpg'),
  ('Coffret Premium Playmat Célébrations (Pikachu V-UNION)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/251217_400w.jpg'),
  ('Pokébox Célébrations (Lance''s Dracaufeu V)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/251986_400w.jpg'),
  ('Pokébox International Célébrations (Lance''s Dracaufeu V)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/251987_400w.jpg'),
  ('Pokébox International Célébrations (Dark Nymphali V)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/251988_400w.jpg'),
  ('Pokébox Célébrations (Dark Nymphali V)', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/251989_400w.jpg'),
  ('Coffret Prime Célébrations', 'Coffret', 'Célébrations', 'https://tcgplayer-cdn.tcgplayer.com/product/252416_400w.jpg'),
  ('ETB Évolution Céleste (Pyroli/Voltali/Noctali/Phyllali)', 'ETB', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/242434_400w.jpg'),
  ('Tripack Évolution Céleste (Bekaglaçon)', 'Scellé', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/242435_400w.jpg'),
  ('Display Évolution Céleste', 'Display', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/242436_400w.jpg'),
  ('Blister premium Évolution Céleste (Luxray)', 'Scellé', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/242437_400w.jpg'),
  ('Booster sleeved Évolution Céleste', 'Booster', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/242438_400w.jpg'),
  ('ETB Évolution Céleste (Givrali/Aquali/Nymphali/Mentali)', 'ETB', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/242443_400w.jpg'),
  ('Tripack Évolution Céleste (Noctali)', 'Scellé', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/242444_400w.jpg'),
  ('Blister premium Évolution Céleste (Roitiflam)', 'Scellé', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/242445_400w.jpg'),
  ('Blister Évolution Céleste (Évoli)', 'Scellé', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/242447_400w.jpg'),
  ('Blister Évolution Céleste (Ramoloss de Galar)', 'Scellé', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/242448_400w.jpg'),
  ('Kit Avant-Première Évolution Céleste', 'Coffret', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/242449_400w.jpg'),
  ('Display Kit Avant-Première Évolution Céleste', 'Display', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/242450_400w.jpg'),
  ('Stade Avant-Première Évolution Céleste', 'Coffret', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/243425_400w.jpg'),
  ('Booster Évolution Céleste', 'Booster', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/244337_400w.jpg'),
  ('ETB Pokémon Center Évolution Céleste (Givrali/Aquali/Nymphali/Mentali)', 'ETB', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/245352_400w.jpg'),
  ('ETB Pokémon Center Évolution Céleste (Voltali/Pyroli/Noctali/Phyllali)', 'ETB', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/245376_400w.jpg'),
  ('Coffret spécial Mewtwo V-UNION Évolution Céleste', 'Coffret', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/245877_400w.jpg'),
  ('Coffret spécial Amphinobi V-UNION Évolution Céleste', 'Coffret', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/245878_400w.jpg'),
  ('Coffret spécial Zacian V-UNION Évolution Céleste', 'Coffret', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/245879_400w.jpg'),
  ('Blister premium Évolution Céleste (Démolosse)', 'Scellé', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/247603_400w.jpg'),
  ('Blister Évolution Céleste (Octillery)', 'Scellé', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/247604_400w.jpg'),
  ('Tripack Évolution Céleste', 'Scellé', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/650863_400w.jpg'),
  ('Fun Pack Évolution Céleste', 'Booster', 'Évolution Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/662620_400w.jpg'),
  ('Booster Règne de Glace', 'Booster', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/236257_400w.jpg'),
  ('Display Règne de Glace', 'Display', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/236258_400w.jpg'),
  ('ETB Règne de Glace (Ice Rider Sylveroy)', 'ETB', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/236260_400w.jpg'),
  ('ETB Règne de Glace (Shadow Rider Sylveroy)', 'ETB', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/236261_400w.jpg'),
  ('Kit Avant-Première Règne de Glace', 'Coffret', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/236265_400w.jpg'),
  ('Display Kit Avant-Première Règne de Glace', 'Display', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/236266_400w.jpg'),
  ('Tripack Règne de Glace (Évoli)', 'Scellé', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/236268_400w.jpg'),
  ('Tripack Règne de Glace (Ronflex)', 'Scellé', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/236269_400w.jpg'),
  ('Blister Règne de Glace (Phanpy)', 'Scellé', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/236272_400w.jpg'),
  ('Blister Règne de Glace (Morpeko)', 'Scellé', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/236273_400w.jpg'),
  ('Blister premium Règne de Glace (Braségali)', 'Scellé', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/236276_400w.jpg'),
  ('Blister premium Règne de Glace (Archéduc)', 'Scellé', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/236278_400w.jpg'),
  ('Coffret Ice Rider Sylveroy V Règne de Glace', 'Coffret', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/240975_400w.jpg'),
  ('Coffret Shadow Rider Sylveroy V Règne de Glace', 'Coffret', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/240977_400w.jpg'),
  ('Booster sleeved Règne de Glace', 'Booster', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/242013_400w.jpg'),
  ('Duopack Règne de Glace (Électhor de Galar V, Artikodin V, Sulfura V)', 'Scellé', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/245856_400w.jpg'),
  ('ETB Pokémon Center Règne de Glace (Ice Rider Sylveroy)', 'ETB', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/247281_400w.jpg'),
  ('ETB Pokémon Center Règne de Glace (Shadow Rider Sylveroy)', 'ETB', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/247282_400w.jpg'),
  ('Fun Pack Règne de Glace', 'Booster', 'Règne de Glace', 'https://tcgplayer-cdn.tcgplayer.com/product/702296_400w.jpg'),
  ('Booster Styles de Combat', 'Booster', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/229276_400w.jpg'),
  ('Display Styles de Combat', 'Display', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/229277_400w.jpg'),
  ('Kit Avant-Première Styles de Combat', 'Coffret', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/229278_400w.jpg'),
  ('Display Kit Avant-Première Styles de Combat', 'Display', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/229279_400w.jpg'),
  ('Blister Styles de Combat (Salamèche)', 'Scellé', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/229280_400w.jpg'),
  ('Blister Styles de Combat (Embrochet)', 'Scellé', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/229281_400w.jpg'),
  ('Tripack Styles de Combat (Voltali)', 'Scellé', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/229282_400w.jpg'),
  ('Tripack Styles de Combat (Évoli)', 'Scellé', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/229283_400w.jpg'),
  ('ETB Styles de Combat (Single Strike Shifours)', 'ETB', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/229284_400w.jpg'),
  ('ETB Styles de Combat (Rapid Strike Shifours)', 'ETB', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/229285_400w.jpg'),
  ('Blister premium Styles de Combat (Tyranocif)', 'Scellé', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/230191_400w.jpg'),
  ('Blister premium Styles de Combat (Corvaillus)', 'Scellé', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/230192_400w.jpg'),
  ('Coffre du dresseur Spring 2021 Tin Styles de Combat', 'Coffret', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/231293_400w.jpg'),
  ('Coffret Rapid Strike Shifours V Styles de Combat', 'Coffret', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/231296_400w.jpg'),
  ('Coffret Single Strike Shifours V Styles de Combat', 'Coffret', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/231297_400w.jpg'),
  ('Coffret Galopa de Galar V Styles de Combat', 'Coffret', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/233359_400w.jpg'),
  ('Pokébox V Strikers Styles de Combat (Tyranocif V)', 'Coffret', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/236377_400w.jpg'),
  ('Pokébox V Strikers Styles de Combat (Pingoléon V)', 'Coffret', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/236378_400w.jpg'),
  ('Blister premium Styles de Combat (Sarmuraï)', 'Scellé', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/236457_400w.jpg'),
  ('Blister premium Styles de Combat (Salarsen)', 'Scellé', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/236458_400w.jpg'),
  ('Pokébox V Strikers Styles de Combat (version internationale, Pingoléon V)', 'Coffret', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/238637_400w.jpg'),
  ('Pokébox V Strikers Styles de Combat (version internationale, Tyranocif V)', 'Coffret', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/238638_400w.jpg'),
  ('Booster sleeved Styles de Combat', 'Booster', 'Styles de Combat', 'https://tcgplayer-cdn.tcgplayer.com/product/251879_400w.jpg'),
  ('ETB Destinées Radieuses', 'ETB', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/228821_400w.jpg'),
  ('Pokébox V Destinées Radieuses (Blancoton V)', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/228822_400w.jpg'),
  ('Pokébox V Destinées Radieuses (Fulgudog V)', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/228823_400w.jpg'),
  ('Pokébox V Destinées Radieuses (Nigosier V)', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/228824_400w.jpg'),
  ('Coffret Destinées Radieuses (Pikachu V)', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/228825_400w.jpg'),
  ('Coffret pin''s Mad Party Destinées Radieuses (Sapereau)', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/228826_400w.jpg'),
  ('Coffret pin''s Mad Party Destinées Radieuses (Dedenne)', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/228827_400w.jpg'),
  ('Coffret pin''s Mad Party Destinées Radieuses (Mr de Galar. Rime)', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/228828_400w.jpg'),
  ('Coffret pin''s Mad Party Destinées Radieuses (Polthégeist)', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/228829_400w.jpg'),
  ('Coffret Premium Destinées Radieuses (chromatique Nostenfer)', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/230391_400w.jpg'),
  ('Coffret Premium Destinées Radieuses (chromatique Lanssorien)', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/230392_400w.jpg'),
  ('Mini Tin Destinées Radieuses (Reshiram)', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/230956_400w.jpg'),
  ('Mini Tin Destinées Radieuses (Zarude)', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/230957_400w.jpg'),
  ('Mini Tin Destinées Radieuses (Celebi)', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/230958_400w.jpg'),
  ('Mini Tin Destinées Radieuses (Manaphy)', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/230959_400w.jpg'),
  ('Mini Tin Destinées Radieuses (Kyogre)', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/230960_400w.jpg'),
  ('Display de Mini Tins Destinées Radieuses', 'Display', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/230961_400w.jpg'),
  ('Booster Destinées Radieuses', 'Booster', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/232636_400w.jpg'),
  ('Coffret pin''s Mad Party Display Destinées Radieuses', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/233315_400w.jpg'),
  ('Coffret Destinées Radieuses (chromatique Nigosier V)', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/240190_400w.jpg'),
  ('Coffret Destinées Radieuses (chromatique Fulgudog V)', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/240191_400w.jpg'),
  ('Coffret Destinées Radieuses (chromatique Blancoton V)', 'Coffret', 'Destinées Radieuses', 'https://tcgplayer-cdn.tcgplayer.com/product/240192_400w.jpg'),
  ('Booster Voltage Éclatant', 'Booster', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/221312_400w.jpg'),
  ('Display Voltage Éclatant', 'Display', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/221313_400w.jpg'),
  ('Tripack Voltage Éclatant (Larméléon)', 'Scellé', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/221744_400w.jpg'),
  ('Tripack Voltage Éclatant (Aquali)', 'Scellé', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/221745_400w.jpg'),
  ('Blister Voltage Éclatant (Ouistempo)', 'Scellé', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/221746_400w.jpg'),
  ('Blister Voltage Éclatant (Flambino)', 'Scellé', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/221747_400w.jpg'),
  ('Kit Avant-Première Voltage Éclatant', 'Coffret', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/221748_400w.jpg'),
  ('Display Kit Avant-Première Voltage Éclatant', 'Display', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/221749_400w.jpg'),
  ('Deck à thème Voltage Éclatant (Dracaufeu)', 'Scellé', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/221750_400w.jpg'),
  ('Deck à thème Voltage Éclatant (Torgamord)', 'Scellé', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/221751_400w.jpg'),
  ('ETB Voltage Éclatant', 'ETB', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/221752_400w.jpg'),
  ('Coffre du dresseur Fall 2020 Tin Voltage Éclatant', 'Coffret', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/222985_400w.jpg'),
  ('ETB Plus Voltage Éclatant (Zamazenta)', 'ETB', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/222986_400w.jpg'),
  ('ETB Plus Voltage Éclatant (Zacian)', 'ETB', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/222987_400w.jpg'),
  ('Coffret Astronelle V Voltage Éclatant', 'Coffret', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/226137_400w.jpg'),
  ('Coffret Premium Galar Sidekicks Voltage Éclatant', 'Coffret', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/228978_400w.jpg'),
  ('Coffret Alakazam V Voltage Éclatant', 'Coffret', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/228979_400w.jpg'),
  ('Blister premium Voltage Éclatant (Dratatin)', 'Scellé', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/230087_400w.jpg'),
  ('Blister premium Voltage Éclatant (Smogogo)', 'Scellé', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/230088_400w.jpg'),
  ('Display de decks à thème Voltage Éclatant', 'Display', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/231693_400w.jpg'),
  ('Booster sleeved Voltage Éclatant', 'Booster', 'Voltage Éclatant', 'https://tcgplayer-cdn.tcgplayer.com/product/245143_400w.jpg'),
  ('Booster La Voie du Maître', 'Booster', 'La Voie du Maître', 'https://tcgplayer-cdn.tcgplayer.com/product/218789_400w.jpg'),
  ('ETB La Voie du Maître', 'ETB', 'La Voie du Maître', 'https://tcgplayer-cdn.tcgplayer.com/product/218791_400w.jpg'),
  ('Coffret pin''s Display: Turffield, Hulbury, & Motostoke Gyms La Voie du Maître', 'Coffret', 'La Voie du Maître', 'https://tcgplayer-cdn.tcgplayer.com/product/218792_400w.jpg'),
  ('Coffret pin''s La Voie du Maître (Hulbury Gym)', 'Coffret', 'La Voie du Maître', 'https://tcgplayer-cdn.tcgplayer.com/product/218794_400w.jpg'),
  ('Coffret pin''s La Voie du Maître (Motostoke Gym)', 'Coffret', 'La Voie du Maître', 'https://tcgplayer-cdn.tcgplayer.com/product/218796_400w.jpg'),
  ('Coffret pin''s La Voie du Maître (Turffield Gym)', 'Coffret', 'La Voie du Maître', 'https://tcgplayer-cdn.tcgplayer.com/product/218797_400w.jpg'),
  ('Coffret pin''s La Voie du Maître (Hammerlocke Gym)', 'Coffret', 'La Voie du Maître', 'https://tcgplayer-cdn.tcgplayer.com/product/218798_400w.jpg'),
  ('Coffret pin''s La Voie du Maître (Ballonlea Gym)', 'Coffret', 'La Voie du Maître', 'https://tcgplayer-cdn.tcgplayer.com/product/218799_400w.jpg'),
  ('Coffret pin''s La Voie du Maître (Spikemuth Gym)', 'Coffret', 'La Voie du Maître', 'https://tcgplayer-cdn.tcgplayer.com/product/218800_400w.jpg'),
  ('Coffret pin''s spécial La Voie du Maître (Stow-on-Side)', 'Coffret', 'La Voie du Maître', 'https://tcgplayer-cdn.tcgplayer.com/product/218802_400w.jpg'),
  ('Coffret pin''s spécial La Voie du Maître (Circhester)', 'Coffret', 'La Voie du Maître', 'https://tcgplayer-cdn.tcgplayer.com/product/218803_400w.jpg'),
  ('Coffret La Voie du Maître (Sorcilence V)', 'Coffret', 'La Voie du Maître', 'https://tcgplayer-cdn.tcgplayer.com/product/218804_400w.jpg'),
  ('Coffret La Voie du Maître (Moumouflon V)', 'Coffret', 'La Voie du Maître', 'https://tcgplayer-cdn.tcgplayer.com/product/218806_400w.jpg'),
  ('Coffret Premium La Voie du Maître (Marnie)', 'Coffret', 'La Voie du Maître', 'https://tcgplayer-cdn.tcgplayer.com/product/218807_400w.jpg'),
  ('Coffret pin''s Display: Ballonlea, Spikemuth, & Hammerlocke Gyms La Voie du Maître', 'Coffret', 'La Voie du Maître', 'https://tcgplayer-cdn.tcgplayer.com/product/218852_400w.jpg'),
  ('Booster Ténèbres Embrasées', 'Booster', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/216852_400w.jpg'),
  ('Display Ténèbres Embrasées', 'Display', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/216853_400w.jpg'),
  ('ETB Ténèbres Embrasées', 'ETB', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/216856_400w.jpg'),
  ('Tripack Ténèbres Embrasées (Évoli)', 'Scellé', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/216857_400w.jpg'),
  ('Tripack Ténèbres Embrasées (Pyroli)', 'Scellé', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/216858_400w.jpg'),
  ('Blister Ténèbres Embrasées (Bibichut)', 'Scellé', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/216859_400w.jpg'),
  ('Blister Ténèbres Embrasées (Pikachu)', 'Scellé', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/216860_400w.jpg'),
  ('Kit Avant-Première Ténèbres Embrasées', 'Coffret', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/216861_400w.jpg'),
  ('Display Kit Avant-Première Ténèbres Embrasées', 'Display', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/216862_400w.jpg'),
  ('Blister premium Ténèbres Embrasées', 'Scellé', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/216863_400w.jpg'),
  ('Display de decks à thème Ténèbres Embrasées', 'Display', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/216864_400w.jpg'),
  ('Deck à thème Ténèbres Embrasées (Darumacho de Galar)', 'Scellé', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/216865_400w.jpg'),
  ('Deck à thème Ténèbres Embrasées (Sirfetch de Galar''d)', 'Scellé', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/216866_400w.jpg'),
  ('Coffret Premium True Steel Ténèbres Embrasées (Zacian)', 'Coffret', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/218839_400w.jpg'),
  ('Coffret Premium True Steel Ténèbres Embrasées (Zamazenta)', 'Coffret', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/218840_400w.jpg'),
  ('Blister premium Ténèbres Embrasées (Lanssorien)', 'Scellé', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/220108_400w.jpg'),
  ('Blister premium Ténèbres Embrasées (Angoliath)', 'Scellé', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/220109_400w.jpg'),
  ('Coffret Sirfetch de Galar''d V Ténèbres Embrasées', 'Coffret', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/220272_400w.jpg'),
  ('Coffret Premium Éthernatos VMAX Ténèbres Embrasées', 'Coffret', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/220277_400w.jpg'),
  ('Booster sleeved Ténèbres Embrasées', 'Booster', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/257320_400w.jpg'),
  ('Fun Pack Ténèbres Embrasées', 'Booster', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/653206_400w.jpg'),
  ('Blister Ténèbres Embrasées (Dunaja & Dunaconda)', 'Scellé', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/668524_400w.jpg'),
  ('Blister Ténèbres Embrasées (Charibari & Pachyradjah)', 'Scellé', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/668526_400w.jpg'),
  ('Coffret Premium Éthernatos VMAX Ténèbres Embrasées (International)', 'Coffret', 'Ténèbres Embrasées', 'https://tcgplayer-cdn.tcgplayer.com/product/712959_400w.jpg'),
  ('Display Clash des Rebelles', 'Display', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/210561_400w.jpg'),
  ('Booster Clash des Rebelles', 'Booster', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/210562_400w.jpg'),
  ('Coffret Polthégeist V Clash des Rebelles', 'Coffret', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/210563_400w.jpg'),
  ('Blister Clash des Rebelles (Démanta)', 'Scellé', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/210564_400w.jpg'),
  ('Blister Clash des Rebelles (Noarfang)', 'Scellé', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/210565_400w.jpg'),
  ('Coffret figurine Clash des Rebelles', 'Coffret', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/210566_400w.jpg'),
  ('Tripack Clash des Rebelles (Duralugon)', 'Scellé', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/210567_400w.jpg'),
  ('Tripack Clash des Rebelles (Rayquaza)', 'Scellé', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/210568_400w.jpg'),
  ('Display de decks à thème Clash des Rebelles', 'Display', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/210569_400w.jpg'),
  ('Deck à thème Clash des Rebelles (Zamazenta)', 'Scellé', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/210570_400w.jpg'),
  ('Deck à thème Clash des Rebelles (Zacian)', 'Scellé', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/210571_400w.jpg'),
  ('ETB Clash des Rebelles', 'ETB', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/210572_400w.jpg'),
  ('Display Kit Avant-Première Clash des Rebelles', 'Display', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/212820_400w.jpg'),
  ('Kit Avant-Première Clash des Rebelles', 'Coffret', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/212821_400w.jpg'),
  ('Coffret Pachyradjah V Clash des Rebelles', 'Coffret', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/214227_400w.jpg'),
  ('Pokébox Légendes de Galar Clash des Rebelles (Zacian V)', 'Coffret', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/214230_400w.jpg'),
  ('Pokébox Légendes de Galar Clash des Rebelles (Zamazenta V)', 'Coffret', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/214231_400w.jpg'),
  ('Booster sleeved Clash des Rebelles', 'Booster', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/264421_400w.jpg'),
  ('Blister premium Clash des Rebelles (Ectoplasma)', 'Scellé', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/276575_400w.jpg'),
  ('Blister premium Clash des Rebelles (Ixon de Galar)', 'Scellé', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/276576_400w.jpg'),
  ('Pokébox Légendes de Galar Clash des Rebelles (version internationale, Zacian V)', 'Coffret', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/279257_400w.jpg'),
  ('Pokébox Légendes de Galar Clash des Rebelles (version internationale, Zamazenta V)', 'Coffret', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/279258_400w.jpg'),
  ('Blister Clash des Rebelles (Voltoutou & Fulgudog)', 'Scellé', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/668516_400w.jpg'),
  ('Blister Clash des Rebelles (Miaouss de Galar & Berserkatt de Galar)', 'Scellé', 'Clash des Rebelles', 'https://tcgplayer-cdn.tcgplayer.com/product/668520_400w.jpg'),
  ('Display Épée et Bouclier', 'Display', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/206027_400w.jpg'),
  ('Booster Épée et Bouclier', 'Booster', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/206028_400w.jpg'),
  ('Tripack Épée et Bouclier (Morpeko)', 'Scellé', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/206029_400w.jpg'),
  ('Tripack Épée et Bouclier (Ponyta de Galar)', 'Scellé', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/206030_400w.jpg'),
  ('Blister Épée et Bouclier (Moumouton)', 'Scellé', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/206031_400w.jpg'),
  ('Blister Épée et Bouclier (Tournicoton)', 'Scellé', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/206032_400w.jpg'),
  ('Display Kit Avant-Première Épée et Bouclier', 'Display', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/206033_400w.jpg'),
  ('Display de decks à thème Épée et Bouclier', 'Display', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/206034_400w.jpg'),
  ('Deck à thème Épée et Bouclier (Pyrobut)', 'Scellé', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/206035_400w.jpg'),
  ('Deck à thème Épée et Bouclier (Lézargus)', 'Scellé', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/206036_400w.jpg'),
  ('Deck à thème Épée et Bouclier (Gorythmic)', 'Scellé', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/206037_400w.jpg'),
  ('ETB Épée et Bouclier (Zacian)', 'ETB', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/206038_400w.jpg'),
  ('ETB Épée et Bouclier (Zamazenta)', 'ETB', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/206039_400w.jpg'),
  ('Kit Avant-Première Épée et Bouclier', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/206040_400w.jpg'),
  ('Pokébox Galar Partenaires Épée et Bouclier (Lézargus V)', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/206417_400w.jpg'),
  ('Pokébox Galar Partenaires Épée et Bouclier (Pyrobut V)', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/206420_400w.jpg'),
  ('Pokébox Galar Partenaires Épée et Bouclier (Gorythmic V)', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/206422_400w.jpg'),
  ('Coffret Salarsen V Épée et Bouclier', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/206424_400w.jpg'),
  ('Coffre du dresseur Spring 2020 Tin Épée et Bouclier', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/209531_400w.jpg'),
  ('Coffret pin''s Ronflex Épée et Bouclier', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/210576_400w.jpg'),
  ('Coffret pin''s Morpeko Épée et Bouclier', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/210577_400w.jpg'),
  ('Coffret Galar Partenaires Épée et Bouclier (Pyrobut V)', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/220750_400w.jpg'),
  ('Coffret Galar Partenaires Épée et Bouclier (Gorythmic V)', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/220751_400w.jpg'),
  ('Coffret Galar Partenaires Épée et Bouclier (Lézargus V)', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/220752_400w.jpg'),
  ('Booster sleeved Sword and Shield Base Set Épée et Bouclier', 'Booster', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/263544_400w.jpg'),
  ('Pokébox Galar Partenaires International Épée et Bouclier (Lézargus V)', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/282885_400w.jpg'),
  ('Pokébox Galar Partenaires International Épée et Bouclier (Pyrobut V)', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/282886_400w.jpg'),
  ('Pokébox Galar Partenaires International Épée et Bouclier (Gorythmic V)', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/282887_400w.jpg'),
  ('Pokébox Légendes de Galar + Galar Partenaires Tin 2-pack Épée et Bouclier (Zacian V/Gorythmic V)', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/287500_400w.jpg'),
  ('Pokébox Légendes de Galar + Galar Partenaires Tin 2-pack Épée et Bouclier (Zacian V/Lézargus V)', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/287502_400w.jpg'),
  ('Pokébox Légendes de Galar + Galar Partenaires Tin 2-pack Épée et Bouclier (Zacian V/Pyrobut V)', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/287503_400w.jpg'),
  ('Pokébox Légendes de Galar + Galar Partenaires Tin 2-pack Épée et Bouclier (Zamazenta V/Pyrobut V)', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/287504_400w.jpg'),
  ('Pokébox Légendes de Galar + Galar Partenaires Tin 2-pack Épée et Bouclier (Zamazenta V/Lézargus V)', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/287505_400w.jpg'),
  ('Pokébox Légendes de Galar + Galar Partenaires Tin 2-pack Épée et Bouclier (Zamazenta V/Gorythmic V)', 'Coffret', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/287507_400w.jpg'),
  ('Blister Épée et Bouclier (Type:Null & Silvallié)', 'Scellé', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/665630_400w.jpg'),
  ('Blister Épée et Bouclier (Sovkipou & Sarmuraï)', 'Scellé', 'Épée et Bouclier', 'https://tcgplayer-cdn.tcgplayer.com/product/668504_400w.jpg'),
  ('Pokébox Destinées Occultes (Léviator GX)', 'Coffret', 'Destinées Occultes', 'https://tcgplayer-cdn.tcgplayer.com/product/193436_400w.jpg'),
  ('Pokébox Destinées Occultes (Dracaufeu GX)', 'Coffret', 'Destinées Occultes', 'https://tcgplayer-cdn.tcgplayer.com/product/193437_400w.jpg'),
  ('Pokébox Destinées Occultes (Raichu GX)', 'Coffret', 'Destinées Occultes', 'https://tcgplayer-cdn.tcgplayer.com/product/193438_400w.jpg'),
  ('Coffret pin''s Destinées Occultes (Mew)', 'Coffret', 'Destinées Occultes', 'https://tcgplayer-cdn.tcgplayer.com/product/193439_400w.jpg'),
  ('Coffret pin''s Destinées Occultes (Mewtwo)', 'Coffret', 'Destinées Occultes', 'https://tcgplayer-cdn.tcgplayer.com/product/193440_400w.jpg'),
  ('ETB Destinées Occultes', 'ETB', 'Destinées Occultes', 'https://tcgplayer-cdn.tcgplayer.com/product/194729_400w.jpg'),
  ('Coffret Poké Ball Destinées Occultes (chromatique Zoroark)', 'Coffret', 'Destinées Occultes', 'https://tcgplayer-cdn.tcgplayer.com/product/198523_400w.jpg'),
  ('Coffret Poké Ball Destinées Occultes (chromatique Métalosse)', 'Coffret', 'Destinées Occultes', 'https://tcgplayer-cdn.tcgplayer.com/product/198524_400w.jpg'),
  ('Booster Destinées Occultes', 'Booster', 'Destinées Occultes', 'https://tcgplayer-cdn.tcgplayer.com/product/198634_400w.jpg'),
  ('Coffret Ultra-Premium Destinées Occultes', 'Coffret', 'Destinées Occultes', 'https://tcgplayer-cdn.tcgplayer.com/product/199466_400w.jpg'),
  ('Coffret Destinées Occultes (Dracaufeu GX)', 'Coffret', 'Destinées Occultes', 'https://tcgplayer-cdn.tcgplayer.com/product/205159_400w.jpg'),
  ('Coffret Destinées Occultes (Léviator GX)', 'Coffret', 'Destinées Occultes', 'https://tcgplayer-cdn.tcgplayer.com/product/205160_400w.jpg'),
  ('Coffret Destinées Occultes (Raichu GX)', 'Coffret', 'Destinées Occultes', 'https://tcgplayer-cdn.tcgplayer.com/product/205161_400w.jpg'),
  ('Coffret Premium Powers Destinées Occultes', 'Coffret', 'Destinées Occultes', 'https://tcgplayer-cdn.tcgplayer.com/product/206302_400w.jpg'),
  ('Display Éclipse Cosmique', 'Display', 'Éclipse Cosmique', 'https://tcgplayer-cdn.tcgplayer.com/product/199261_400w.jpg'),
  ('Booster Éclipse Cosmique', 'Booster', 'Éclipse Cosmique', 'https://tcgplayer-cdn.tcgplayer.com/product/199263_400w.jpg'),
  ('Deck à thème Éclipse Cosmique (Kyogre)', 'Scellé', 'Éclipse Cosmique', 'https://tcgplayer-cdn.tcgplayer.com/product/199305_400w.jpg'),
  ('Deck à thème Éclipse Cosmique (Groudon)', 'Scellé', 'Éclipse Cosmique', 'https://tcgplayer-cdn.tcgplayer.com/product/199306_400w.jpg'),
  ('Display de decks à thème Éclipse Cosmique', 'Display', 'Éclipse Cosmique', 'https://tcgplayer-cdn.tcgplayer.com/product/199307_400w.jpg'),
  ('ETB Éclipse Cosmique', 'ETB', 'Éclipse Cosmique', 'https://tcgplayer-cdn.tcgplayer.com/product/199308_400w.jpg'),
  ('Display Kit Avant-Première Éclipse Cosmique', 'Display', 'Éclipse Cosmique', 'https://tcgplayer-cdn.tcgplayer.com/product/199309_400w.jpg'),
  ('Kit Avant-Première Éclipse Cosmique', 'Coffret', 'Éclipse Cosmique', 'https://tcgplayer-cdn.tcgplayer.com/product/199310_400w.jpg'),
  ('Tripack Éclipse Cosmique (Victini)', 'Scellé', 'Éclipse Cosmique', 'https://tcgplayer-cdn.tcgplayer.com/product/199766_400w.jpg'),
  ('Tripack Éclipse Cosmique (Celebi)', 'Scellé', 'Éclipse Cosmique', 'https://tcgplayer-cdn.tcgplayer.com/product/199767_400w.jpg'),
  ('Blister Éclipse Cosmique (Magirêve)', 'Scellé', 'Éclipse Cosmique', 'https://tcgplayer-cdn.tcgplayer.com/product/199768_400w.jpg'),
  ('Blister Éclipse Cosmique (Terrakium)', 'Scellé', 'Éclipse Cosmique', 'https://tcgplayer-cdn.tcgplayer.com/product/199769_400w.jpg'),
  ('Coffret spécial Pikachu GX & Évoli GX Éclipse Cosmique', 'Coffret', 'Éclipse Cosmique', 'https://tcgplayer-cdn.tcgplayer.com/product/199772_400w.jpg'),
  ('Booster sleeved Éclipse Cosmique', 'Booster', 'Éclipse Cosmique', 'https://tcgplayer-cdn.tcgplayer.com/product/546609_400w.jpg'),
  ('Blister Éclipse Cosmique (Meltan & Melmetal)', 'Scellé', 'Éclipse Cosmique', 'https://tcgplayer-cdn.tcgplayer.com/product/668510_400w.jpg'),
  ('Blister Éclipse Cosmique (Caninos & Arcanin)', 'Scellé', 'Éclipse Cosmique', 'https://tcgplayer-cdn.tcgplayer.com/product/668512_400w.jpg'),
  ('Display Harmonie des Esprits', 'Display', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/191882_400w.jpg'),
  ('Booster Harmonie des Esprits', 'Booster', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/191883_400w.jpg'),
  ('Tripack Harmonie des Esprits (Ama-Ama)', 'Scellé', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/191884_400w.jpg'),
  ('Tripack Harmonie des Esprits (Lucanon)', 'Scellé', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/191885_400w.jpg'),
  ('Blister Harmonie des Esprits (Pikachu)', 'Scellé', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/191886_400w.jpg'),
  ('Blister Harmonie des Esprits (Simularbre)', 'Scellé', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/191887_400w.jpg'),
  ('Deck à thème Harmonie des Esprits « Soaring Storm » (Dracolosse)', 'Scellé', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/191888_400w.jpg'),
  ('Deck à thème Harmonie des Esprits « Laser Focus » (Necrozma)', 'Scellé', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/191889_400w.jpg'),
  ('ETB Harmonie des Esprits', 'ETB', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/193052_400w.jpg'),
  ('Pokébox Power Partnership Harmonie des Esprits (Mewtwo & Mew GX)', 'Coffret', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/194735_400w.jpg'),
  ('Pokébox Power Partnership Harmonie des Esprits (Lucario & Melmetal GX)', 'Coffret', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/194736_400w.jpg'),
  ('Pokébox Power Partnership Harmonie des Esprits (Carchacrok & Giratina GX)', 'Coffret', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/194737_400w.jpg'),
  ('Kit Avant-Première Harmonie des Esprits', 'Coffret', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/195612_400w.jpg'),
  ('Coffret Porygon-Z GX Harmonie des Esprits', 'Coffret', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/198521_400w.jpg'),
  ('Coffret Pale Moon GX Harmonie des Esprits', 'Coffret', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/198528_400w.jpg'),
  ('Blister premium Harmonie des Esprits (Noctali)', 'Scellé', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/229579_400w.jpg'),
  ('Blister premium Harmonie des Esprits (Mentali)', 'Scellé', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/229580_400w.jpg'),
  ('Tripack Harmonie des Esprits', 'Scellé', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/232313_400w.jpg'),
  ('Mini booster Harmonie des Esprits', 'Booster', 'Harmonie des Esprits', 'https://tcgplayer-cdn.tcgplayer.com/product/686509_400w.jpg'),
  ('Display Alliance Infaillible', 'Display', 'Alliance Infaillible', 'https://tcgplayer-cdn.tcgplayer.com/product/185717_400w.jpg'),
  ('Booster Alliance Infaillible', 'Booster', 'Alliance Infaillible', 'https://tcgplayer-cdn.tcgplayer.com/product/185718_400w.jpg'),
  ('ETB Alliance Infaillible', 'ETB', 'Alliance Infaillible', 'https://tcgplayer-cdn.tcgplayer.com/product/185719_400w.jpg'),
  ('Deck à thème Battle Minds Alliance Infaillible (Mewtwo)', 'Scellé', 'Alliance Infaillible', 'https://tcgplayer-cdn.tcgplayer.com/product/188399_400w.jpg'),
  ('Deck à thème Lightning Loop Alliance Infaillible (Zeraora)', 'Scellé', 'Alliance Infaillible', 'https://tcgplayer-cdn.tcgplayer.com/product/188400_400w.jpg'),
  ('Tripack Alliance Infaillible (Jungko)', 'Scellé', 'Alliance Infaillible', 'https://tcgplayer-cdn.tcgplayer.com/product/188410_400w.jpg'),
  ('Tripack Alliance Infaillible (Typhlosion)', 'Scellé', 'Alliance Infaillible', 'https://tcgplayer-cdn.tcgplayer.com/product/188411_400w.jpg'),
  ('Blister Alliance Infaillible (Évoli)', 'Scellé', 'Alliance Infaillible', 'https://tcgplayer-cdn.tcgplayer.com/product/188412_400w.jpg'),
  ('Blister Alliance Infaillible (Pikachu)', 'Scellé', 'Alliance Infaillible', 'https://tcgplayer-cdn.tcgplayer.com/product/188413_400w.jpg'),
  ('Coffret Ossatueur d''Alola GX Alliance Infaillible', 'Coffret', 'Alliance Infaillible', 'https://tcgplayer-cdn.tcgplayer.com/product/189658_400w.jpg'),
  ('Kit Avant-Première Alliance Infaillible', 'Coffret', 'Alliance Infaillible', 'https://tcgplayer-cdn.tcgplayer.com/product/189823_400w.jpg'),
  ('Coffret Kangourex GX Alliance Infaillible', 'Coffret', 'Alliance Infaillible', 'https://tcgplayer-cdn.tcgplayer.com/product/192083_400w.jpg'),
  ('Coffret Premium Tortank GX Alliance Infaillible', 'Coffret', 'Alliance Infaillible', 'https://tcgplayer-cdn.tcgplayer.com/product/192230_400w.jpg'),
  ('Coffret figurine Reshiram & Dracaufeu GX Alliance Infaillible', 'Coffret', 'Alliance Infaillible', 'https://tcgplayer-cdn.tcgplayer.com/product/194597_400w.jpg'),
  ('Tripack Alliance Infaillible', 'Scellé', 'Alliance Infaillible', 'https://tcgplayer-cdn.tcgplayer.com/product/232315_400w.jpg'),
  ('Blister Alliance Infaillible (Steelix)', 'Scellé', 'Alliance Infaillible', 'https://tcgplayer-cdn.tcgplayer.com/product/240188_400w.jpg'),
  ('Blister Alliance Infaillible (Wailord)', 'Scellé', 'Alliance Infaillible', 'https://tcgplayer-cdn.tcgplayer.com/product/240189_400w.jpg'),
  ('Booster sleeved Alliance Infaillible', 'Booster', 'Alliance Infaillible', null),
  ('Coffre du dresseur Détective Pikachu', 'Coffret', 'Détective Pikachu', 'https://tcgplayer-cdn.tcgplayer.com/product/185244_400w.jpg'),
  ('Booster Détective Pikachu', 'Booster', 'Détective Pikachu', 'https://tcgplayer-cdn.tcgplayer.com/product/187239_400w.jpg'),
  ('Booster spécial Promo Détective Pikachu', 'Booster', 'Détective Pikachu', 'https://tcgplayer-cdn.tcgplayer.com/product/189810_400w.jpg'),
  ('Duopack Détective Pikachu', 'Scellé', 'Détective Pikachu', 'https://tcgplayer-cdn.tcgplayer.com/product/264258_400w.jpg'),
  ('Coffret figurine Cafe Détective Pikachu', 'Coffret', 'Détective Pikachu', 'https://tcgplayer-cdn.tcgplayer.com/product/264420_400w.jpg'),
  ('Pokébox Détective Pikachu (Dracaufeu)', 'Coffret', 'Détective Pikachu', 'https://tcgplayer-cdn.tcgplayer.com/product/502477_400w.jpg'),
  ('Pokébox Détective Pikachu (Mewtwo)', 'Coffret', 'Détective Pikachu', 'https://tcgplayer-cdn.tcgplayer.com/product/502478_400w.jpg'),
  ('Coffret Towering Splash GX Duo de Choc', 'Coffret', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/181693_400w.jpg'),
  ('Display Duo de Choc', 'Display', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/181698_400w.jpg'),
  ('Booster Duo de Choc', 'Booster', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/181699_400w.jpg'),
  ('Tripack Duo de Choc (Deoxys)', 'Scellé', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/181700_400w.jpg'),
  ('Tripack Duo de Choc (Ultra Necrozma)', 'Scellé', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/181701_400w.jpg'),
  ('Blister Duo de Choc (Mimiqui)', 'Scellé', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/181702_400w.jpg'),
  ('Blister Duo de Choc (Pikachu)', 'Scellé', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/181703_400w.jpg'),
  ('ETB Duo de Choc', 'ETB', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/181704_400w.jpg'),
  ('Deck à thème Duo de Choc « Relentless Flame » (Dracaufeu)', 'Scellé', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/181705_400w.jpg'),
  ('Deck à thème Duo de Choc « Torrential Cannon » (Tortank)', 'Scellé', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/181706_400w.jpg'),
  ('Kit Avant-Première Duo de Choc', 'Coffret', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/183975_400w.jpg'),
  ('Coffret Melmetal GX Duo de Choc', 'Coffret', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/185246_400w.jpg'),
  ('Pokébox TAG TEAM Duo de Choc (Celebi & Florizarre GX)', 'Coffret', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/185256_400w.jpg'),
  ('Pokébox TAG TEAM Duo de Choc (Évoli & Ronflex GX)', 'Coffret', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/185257_400w.jpg'),
  ('Pokébox TAG TEAM Duo de Choc (Pikachu & Zekrom GX)', 'Coffret', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/185258_400w.jpg'),
  ('Booster sleeved Duo de Choc', 'Booster', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/524330_400w.jpg'),
  ('Display Kit Avant-Première Duo de Choc', 'Display', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/547128_400w.jpg'),
  ('Blister premium Duo de Choc (Léviator)', 'Scellé', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/624521_400w.jpg'),
  ('Blister premium Duo de Choc (Raichu)', 'Scellé', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/624522_400w.jpg'),
  ('Booster Mini Duo de Choc', 'Booster', 'Duo de Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/690691_400w.jpg'),
  ('Display Tonnerre Perdu', 'Display', 'Tonnerre Perdu', 'https://tcgplayer-cdn.tcgplayer.com/product/175509_400w.jpg'),
  ('Booster Tonnerre Perdu', 'Booster', 'Tonnerre Perdu', 'https://tcgplayer-cdn.tcgplayer.com/product/175510_400w.jpg'),
  ('ETB Tonnerre Perdu', 'ETB', 'Tonnerre Perdu', 'https://tcgplayer-cdn.tcgplayer.com/product/175511_400w.jpg'),
  ('Deck à thème Tonnerre Perdu « Blazing Volcano » (Entei)', 'Scellé', 'Tonnerre Perdu', 'https://tcgplayer-cdn.tcgplayer.com/product/177527_400w.jpg'),
  ('Deck à thème Tonnerre Perdu « Storm Caller » (Raikou)', 'Scellé', 'Tonnerre Perdu', 'https://tcgplayer-cdn.tcgplayer.com/product/177528_400w.jpg'),
  ('Coffret Premium Island Guardians GX Tonnerre Perdu', 'Coffret', 'Tonnerre Perdu', 'https://tcgplayer-cdn.tcgplayer.com/product/177864_400w.jpg'),
  ('Tripack Tonnerre Perdu (Altaria)', 'Scellé', 'Tonnerre Perdu', 'https://tcgplayer-cdn.tcgplayer.com/product/177904_400w.jpg'),
  ('Tripack Tonnerre Perdu (Noadkoko d''Alola)', 'Scellé', 'Tonnerre Perdu', 'https://tcgplayer-cdn.tcgplayer.com/product/177905_400w.jpg'),
  ('Blister Tonnerre Perdu (Tritox)', 'Scellé', 'Tonnerre Perdu', 'https://tcgplayer-cdn.tcgplayer.com/product/177906_400w.jpg'),
  ('Blister Tonnerre Perdu (Rowlett)', 'Scellé', 'Tonnerre Perdu', 'https://tcgplayer-cdn.tcgplayer.com/product/177907_400w.jpg'),
  ('Kit Avant-Première Tonnerre Perdu', 'Coffret', 'Tonnerre Perdu', 'https://tcgplayer-cdn.tcgplayer.com/product/179423_400w.jpg'),
  ('Coffre du dresseur Fall 2018 Tonnerre Perdu', 'Coffret', 'Tonnerre Perdu', 'https://tcgplayer-cdn.tcgplayer.com/product/180518_400w.jpg'),
  ('Coffret pin''s Island Guardians GX Premium Tonnerre Perdu', 'Coffret', 'Tonnerre Perdu', 'https://tcgplayer-cdn.tcgplayer.com/product/181707_400w.jpg'),
  ('Coffret spécial Pyroli GX Tonnerre Perdu', 'Coffret', 'Tonnerre Perdu', 'https://tcgplayer-cdn.tcgplayer.com/product/181708_400w.jpg'),
  ('Coffret spécial Voltali GX Tonnerre Perdu', 'Coffret', 'Tonnerre Perdu', 'https://tcgplayer-cdn.tcgplayer.com/product/181709_400w.jpg'),
  ('Coffret spécial Aquali GX Tonnerre Perdu', 'Coffret', 'Tonnerre Perdu', 'https://tcgplayer-cdn.tcgplayer.com/product/181710_400w.jpg'),
  ('Launch Kit Tonnerre Perdu', 'Scellé', 'Tonnerre Perdu', 'https://tcgplayer-cdn.tcgplayer.com/product/229391_400w.jpg'),
  ('Fun Pack Tonnerre Perdu', 'Booster', 'Tonnerre Perdu', 'https://tcgplayer-cdn.tcgplayer.com/product/684508_400w.jpg'),
  ('Booster Majesté des Dragons', 'Booster', 'Majesté des Dragons', 'https://tcgplayer-cdn.tcgplayer.com/product/173392_400w.jpg'),
  ('ETB Majesté des Dragons', 'ETB', 'Majesté des Dragons', 'https://tcgplayer-cdn.tcgplayer.com/product/173393_400w.jpg'),
  ('Coffret pin''s Majesté des Dragons (Latias)', 'Coffret', 'Majesté des Dragons', 'https://tcgplayer-cdn.tcgplayer.com/product/175062_400w.jpg'),
  ('Coffret pin''s Majesté des Dragons (Latios)', 'Coffret', 'Majesté des Dragons', 'https://tcgplayer-cdn.tcgplayer.com/product/175063_400w.jpg'),
  ('Coffret Super-Premium Majesté des Dragons', 'Coffret', 'Majesté des Dragons', 'https://tcgplayer-cdn.tcgplayer.com/product/175560_400w.jpg'),
  ('Coffret Premium Légendes de Unova GX Majesté des Dragons', 'Coffret', 'Majesté des Dragons', 'https://tcgplayer-cdn.tcgplayer.com/product/179033_400w.jpg'),
  ('Coffret figurine Ultra Necrozma GX Majesté des Dragons', 'Coffret', 'Majesté des Dragons', 'https://tcgplayer-cdn.tcgplayer.com/product/179038_400w.jpg'),
  ('Coffret spécial Drattak GX Majesté des Dragons', 'Coffret', 'Majesté des Dragons', 'https://tcgplayer-cdn.tcgplayer.com/product/180522_400w.jpg'),
  ('Coffret spécial White Kyurem GX Majesté des Dragons', 'Coffret', 'Majesté des Dragons', 'https://tcgplayer-cdn.tcgplayer.com/product/180526_400w.jpg'),
  ('Display Tempête Céleste', 'Display', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/170273_400w.jpg'),
  ('Booster Tempête Céleste', 'Booster', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/170274_400w.jpg'),
  ('Tripack Tempête Céleste (Tokorico)', 'Scellé', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/170275_400w.jpg'),
  ('Tripack Tempête Céleste (Tokopiyon)', 'Scellé', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/170276_400w.jpg'),
  ('ETB Tempête Céleste', 'ETB', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/170277_400w.jpg'),
  ('Deck à thème Tempête Céleste « Leaf Charge » (Jungko)', 'Scellé', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/170278_400w.jpg'),
  ('Deck à thème Tempête Céleste « Hydro Fury » (Laggron)', 'Scellé', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/170279_400w.jpg'),
  ('Kit Avant-Première Tempête Céleste', 'Coffret', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/170280_400w.jpg'),
  ('Deck de combat Tempête Céleste (Méga-Dracaufeu X)', 'Scellé', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/175552_400w.jpg'),
  ('Deck de combat Tempête Céleste (Méga-Tortank)', 'Scellé', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/175553_400w.jpg'),
  ('Deck de combat Tempête Céleste (Méga-Tortank & Méga-Dracaufeu X)', 'Scellé', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/175554_400w.jpg'),
  ('Pokébox Evolution Celebration Tempête Céleste (Givrali GX)', 'Coffret', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/175555_400w.jpg'),
  ('Pokébox Evolution Celebration Tempête Céleste (Phyllali GX)', 'Coffret', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/175556_400w.jpg'),
  ('Pokébox Evolution Celebration Tempête Céleste (Nymphali GX)', 'Coffret', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/175557_400w.jpg'),
  ('Coffret Solgaleo GX Tempête Céleste', 'Coffret', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/175558_400w.jpg'),
  ('Coffret Lunala GX Tempête Céleste', 'Coffret', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/175559_400w.jpg'),
  ('Coffret Solgaleo GX & Lunala GX Box Tempête Céleste', 'Coffret', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/175561_400w.jpg'),
  ('Blister Tempête Céleste (Tokotoro)', 'Scellé', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/177898_400w.jpg'),
  ('Blister Tempête Céleste (Tokopisco)', 'Scellé', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/177899_400w.jpg'),
  ('Display Kit Avant-Première Tempête Céleste', 'Display', 'Tempête Céleste', 'https://tcgplayer-cdn.tcgplayer.com/product/451149_400w.jpg'),
  ('Display Lumière Interdite', 'Display', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/164296_400w.jpg'),
  ('Booster Lumière Interdite', 'Booster', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/164297_400w.jpg'),
  ('Tripack Lumière Interdite (Miasmax)', 'Scellé', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/164298_400w.jpg'),
  ('Tripack Lumière Interdite (Regigigas)', 'Scellé', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/164299_400w.jpg'),
  ('Booster sleeved Lumière Interdite', 'Booster', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/164300_400w.jpg'),
  ('Blister Lumière Interdite (Noeunoeuf)', 'Scellé', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/164301_400w.jpg'),
  ('Blister Lumière Interdite (Rocabot)', 'Scellé', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/164302_400w.jpg'),
  ('ETB Lumière Interdite', 'ETB', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/164303_400w.jpg'),
  ('Display de decks à thème Lumière Interdite', 'Display', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/164304_400w.jpg'),
  ('Deck à thème Lumière Interdite « Tropical Takedown » (Noadkoko d''Alola)', 'Scellé', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/164305_400w.jpg'),
  ('Deck à thème Lumière Interdite « Twilight Rogue » (Lougaroc)', 'Scellé', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/164306_400w.jpg'),
  ('Coffret Premium Dawn Wings Necrozma Lumière Interdite', 'Coffret', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/164314_400w.jpg'),
  ('Coffret Premium Dusk Mane Necrozma Lumière Interdite', 'Coffret', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/164315_400w.jpg'),
  ('Kit Avant-Première Lumière Interdite', 'Coffret', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/166413_400w.jpg'),
  ('Coffret Premium Forces of Nature GX Lumière Interdite', 'Coffret', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/169414_400w.jpg'),
  ('Coffret Dawn Wings Necrozma Lumière Interdite', 'Coffret', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/246414_400w.jpg'),
  ('Coffret Dusk Mane Necrozma Lumière Interdite', 'Coffret', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/246415_400w.jpg'),
  ('Display Kit Avant-Première Lumière Interdite', 'Display', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/591049_400w.jpg'),
  ('Booster 3-Card Lumière Interdite', 'Booster', 'Lumière Interdite', 'https://tcgplayer-cdn.tcgplayer.com/product/641117_400w.jpg'),
  ('Display Ultra-Prisme', 'Display', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/155661_400w.jpg'),
  ('Booster Ultra-Prisme', 'Booster', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/155662_400w.jpg'),
  ('ETB Ultra-Prisme (Dawn Wings Necrozma)', 'ETB', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/155663_400w.jpg'),
  ('ETB Ultra-Prisme (Dusk Mane Necrozma)', 'ETB', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/155664_400w.jpg'),
  ('Deck à thème Ultra-Prisme « Mach Strike » (Carchacrok)', 'Scellé', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/155665_400w.jpg'),
  ('Deck à thème Ultra-Prisme « Imperial Command » (Pingoléon)', 'Scellé', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/155666_400w.jpg'),
  ('Kit Avant-Première Ultra-Prisme', 'Coffret', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/158254_400w.jpg'),
  ('Coffret Lucario GX Ultra-Prisme', 'Coffret', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/161256_400w.jpg'),
  ('Tripack Ultra-Prisme (Goupix d''Alola)', 'Scellé', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/162037_400w.jpg'),
  ('Tripack Ultra-Prisme (Porygon-Z)', 'Scellé', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/162038_400w.jpg'),
  ('Blister Ultra-Prisme (Sabelette d''Alola)', 'Scellé', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/162039_400w.jpg'),
  ('Blister Ultra-Prisme (Kirlia)', 'Scellé', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/162040_400w.jpg'),
  ('Coffre du dresseur Spring 2018 Tin Ultra-Prisme', 'Coffret', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/162044_400w.jpg'),
  ('Pokébox Necrozma Prism Ultra-Prisme (Dusk Mane Necrozma GX)', 'Coffret', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/162045_400w.jpg'),
  ('Pokébox Necrozma Prism Ultra-Prisme (Dawn Wings Necrozma GX)', 'Coffret', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/162046_400w.jpg'),
  ('Coffret Premium Légendes de Johto GX Box Ultra-Prisme', 'Coffret', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/164232_400w.jpg'),
  ('Coffret Salamèche Sidekick Ultra-Prisme', 'Coffret', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/186105_400w.jpg'),
  ('Tripack Ultra-Prisme', 'Scellé', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/232314_400w.jpg'),
  ('Coffret Légendes de Johto GX Ultra-Prisme', 'Coffret', 'Ultra-Prisme', null),
  ('Display de decks à thème Ultra-Prisme', 'Display', 'Ultra-Prisme', 'https://tcgplayer-cdn.tcgplayer.com/product/450311_400w.jpg'),
  ('Display Invasion Carmin', 'Display', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/146995_400w.jpg'),
  ('Booster Invasion Carmin', 'Booster', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/146996_400w.jpg'),
  ('Coffret Premium Ultra Beasts GX Invasion Carmin (Cancrelove GX & Bamboiselle GX)', 'Coffret', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/149375_400w.jpg'),
  ('Coffret Premium Ultra Beasts GX Invasion Carmin (Mouscoto GX & Câblifère GX)', 'Coffret', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/149376_400w.jpg'),
  ('ETB Invasion Carmin', 'ETB', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/149377_400w.jpg'),
  ('Deck à thème Invasion Carmin « Clanging Thunder » (Ékaïser)', 'Scellé', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/149379_400w.jpg'),
  ('Deck à thème Invasion Carmin « Destruction Fang » (Trioxhydre)', 'Scellé', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/149380_400w.jpg'),
  ('Coffret chromatique Silvallié GX Invasion Carmin', 'Coffret', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/152598_400w.jpg'),
  ('Coffret figurine Silvallié Invasion Carmin', 'Coffret', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/152601_400w.jpg'),
  ('Coffret figurine Marshadow Invasion Carmin', 'Coffret', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/152602_400w.jpg'),
  ('Kit Avant-Première Invasion Carmin', 'Coffret', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/153081_400w.jpg'),
  ('Coffret Engloutyran GX Invasion Carmin', 'Coffret', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/155061_400w.jpg'),
  ('Deck de combat Démétéros vs. Genesect Invasion Carmin', 'Scellé', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/158064_400w.jpg'),
  ('Coffret Pikachu Sidekick Invasion Carmin', 'Coffret', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/166409_400w.jpg'),
  ('Coffret Mimiqui Sidekick Invasion Carmin', 'Coffret', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/166410_400w.jpg'),
  ('Tripack Invasion Carmin (Archéduc)', 'Scellé', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/177872_400w.jpg'),
  ('Tripack Invasion Carmin (Lucario)', 'Scellé', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/177873_400w.jpg'),
  ('Blister Invasion Carmin (Sarmuraï)', 'Scellé', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/177874_400w.jpg'),
  ('Blister Invasion Carmin (Sinistrail)', 'Scellé', 'Invasion Carmin', 'https://tcgplayer-cdn.tcgplayer.com/product/177875_400w.jpg'),
  ('ETB Légendes Brillantes', 'ETB', 'Légendes Brillantes', 'https://tcgplayer-cdn.tcgplayer.com/product/145847_400w.jpg'),
  ('Coffret pin''s Mewtwo Légendes Brillantes', 'Coffret', 'Légendes Brillantes', 'https://tcgplayer-cdn.tcgplayer.com/product/145848_400w.jpg'),
  ('Coffret pin''s Pikachu Légendes Brillantes', 'Coffret', 'Légendes Brillantes', 'https://tcgplayer-cdn.tcgplayer.com/product/145849_400w.jpg'),
  ('Coffret Super-Premium Légendes Brillantes (Ho-Oh GX)', 'Coffret', 'Légendes Brillantes', 'https://tcgplayer-cdn.tcgplayer.com/product/148412_400w.jpg'),
  ('Coffret spécial Zoroark GX Légendes Brillantes', 'Coffret', 'Légendes Brillantes', 'https://tcgplayer-cdn.tcgplayer.com/product/149378_400w.jpg'),
  ('Coffre du dresseur Légendes Brillantes', 'Coffret', 'Légendes Brillantes', 'https://tcgplayer-cdn.tcgplayer.com/product/152603_400w.jpg'),
  ('Coffret pin''s Zoroark Légendes Brillantes', 'Coffret', 'Légendes Brillantes', 'https://tcgplayer-cdn.tcgplayer.com/product/154717_400w.jpg'),
  ('Coffret spécial Raichu GX Légendes Brillantes', 'Coffret', 'Légendes Brillantes', 'https://tcgplayer-cdn.tcgplayer.com/product/155062_400w.jpg'),
  ('Coffret pin''s Marshadow Légendes Brillantes', 'Coffret', 'Légendes Brillantes', 'https://tcgplayer-cdn.tcgplayer.com/product/155596_400w.jpg'),
  ('Booster Légendes Brillantes', 'Booster', 'Légendes Brillantes', 'https://tcgplayer-cdn.tcgplayer.com/product/155880_400w.jpg'),
  ('Coffret figurine chromatique Darkrai GX Légendes Brillantes', 'Coffret', 'Légendes Brillantes', 'https://tcgplayer-cdn.tcgplayer.com/product/161257_400w.jpg'),
  ('Coffret chromatique Zygarde GX Légendes Brillantes', 'Coffret', 'Légendes Brillantes', 'https://tcgplayer-cdn.tcgplayer.com/product/169543_400w.jpg'),
  ('Coffret Premium Powers Légendes Brillantes', 'Coffret', 'Légendes Brillantes', 'https://tcgplayer-cdn.tcgplayer.com/product/209439_400w.jpg'),
  ('Coffret chromatique Darkrai GX Légendes Brillantes', 'Coffret', 'Légendes Brillantes', 'https://tcgplayer-cdn.tcgplayer.com/product/600514_400w.jpg'),
  ('Display Ombres Ardentes', 'Display', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/133773_400w.jpg'),
  ('Booster Ombres Ardentes', 'Booster', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/133774_400w.jpg'),
  ('Coffret pin''s Tokopiyon Ombres Ardentes', 'Coffret', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/133775_400w.jpg'),
  ('ETB Ombres Ardentes', 'ETB', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/133776_400w.jpg'),
  ('Deck à thème Ombres Ardentes « Rock Steady » (Lougaroc)', 'Scellé', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/133777_400w.jpg'),
  ('Deck à thème Ombres Ardentes « Luminous Frost » (Feunard d''Alola)', 'Scellé', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/133778_400w.jpg'),
  ('Blister Ombres Ardentes (Bébécaille)', 'Scellé', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/136597_400w.jpg'),
  ('Blister Ombres Ardentes (Dodoala)', 'Scellé', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/136598_400w.jpg'),
  ('Tripack Ombres Ardentes (Miaouss d''Alola)', 'Scellé', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/136599_400w.jpg'),
  ('Tripack Ombres Ardentes (Cosmog)', 'Scellé', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/136600_400w.jpg'),
  ('Kit Avant-Première Ombres Ardentes', 'Coffret', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/139888_400w.jpg'),
  ('Coffret Sucreine GX Ombres Ardentes', 'Coffret', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/141243_400w.jpg'),
  ('Coffret Premium Dracaufeu GX Ombres Ardentes', 'Coffret', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/148154_400w.jpg'),
  ('Coffret pin''s Team Skull Ombres Ardentes', 'Coffret', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/148417_400w.jpg'),
  ('Pokébox Mysterious Powers Ombres Ardentes (Ho-Oh GX)', 'Coffret', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/148418_400w.jpg'),
  ('Pokébox Mysterious Powers Ombres Ardentes (Necrozma GX)', 'Coffret', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/148419_400w.jpg'),
  ('Pokébox Mysterious Powers Ombres Ardentes (Marshadow GX)', 'Coffret', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/148420_400w.jpg'),
  ('Coffret Ékaïser GX Ombres Ardentes', 'Coffret', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/153454_400w.jpg'),
  ('Coffret figurine Raichu d''Alola Ombres Ardentes', 'Coffret', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/155504_400w.jpg'),
  ('Coffret Challenge Feunard d''Alola GX Ombres Ardentes', 'Coffret', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/218320_400w.jpg'),
  ('Coffret Challenge Lougaroc GX Ombres Ardentes', 'Coffret', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/218321_400w.jpg'),
  ('Booster sleeved Ombres Ardentes', 'Booster', 'Ombres Ardentes', 'https://tcgplayer-cdn.tcgplayer.com/product/550677_400w.jpg'),
  ('Kit du Dresseur SL (Lougaroc & Raichu d''Alola)', 'Scellé', 'Kit du Dresseur SL (Lougarox)', 'https://tcgplayer-cdn.tcgplayer.com/product/152815_400w.jpg'),
  ('Display Gardiens Ascendants', 'Display', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/129888_400w.jpg'),
  ('Booster Gardiens Ascendants', 'Booster', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/129889_400w.jpg'),
  ('ETB Gardiens Ascendants', 'ETB', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/129890_400w.jpg'),
  ('Deck à thème Gardiens Ascendants « Hidden Moon » (Lunala)', 'Scellé', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/129891_400w.jpg'),
  ('Deck à thème Gardiens Ascendants « Steel Sun » (Solgaleo)', 'Scellé', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/129892_400w.jpg'),
  ('Kit Avant-Première Gardiens Ascendants', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/131273_400w.jpg'),
  ('Coffret Méga-Powers Gardiens Ascendants', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/131693_400w.jpg'),
  ('Pokébox Island Guardians Gardiens Ascendants (Tokorico GX)', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/131725_400w.jpg'),
  ('Pokébox Island Guardians Gardiens Ascendants (Tokotoro GX)', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/131726_400w.jpg'),
  ('Coffret figurine Tokorico Gardiens Ascendants', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/131734_400w.jpg'),
  ('Coffret pin''s Tokorico Gardiens Ascendants', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/132237_400w.jpg'),
  ('Coffret Chelours GX Gardiens Ascendants', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/132238_400w.jpg'),
  ('Coffret Premium Oratoria GX Gardiens Ascendants', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/133805_400w.jpg'),
  ('Coffret Premium Archéduc GX Gardiens Ascendants', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/133806_400w.jpg'),
  ('Coffret Premium Félinferno GX Gardiens Ascendants', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/133807_400w.jpg'),
  ('Coffret Premium Méga-Tyranocif EX Gardiens Ascendants', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/133808_400w.jpg'),
  ('Deck de combat Black Kyurem EX vs White Kyurem EX Gardiens Ascendants', 'Scellé', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/133810_400w.jpg'),
  ('Deck de combat Gardiens Ascendants (Ho-Oh)', 'Scellé', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/133811_400w.jpg'),
  ('Deck de combat Gardiens Ascendants (Lugia)', 'Scellé', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/133812_400w.jpg'),
  ('Coffret Premium Mentali GX Gardiens Ascendants', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/137523_400w.jpg'),
  ('Coffret Premium Noctali GX Gardiens Ascendants', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/137524_400w.jpg'),
  ('Coffret chromatique Tokorico GX Gardiens Ascendants', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/137872_400w.jpg'),
  ('Pokébox Triple Effect Gardiens Ascendants (Pyroli)', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/177868_400w.jpg'),
  ('Pokébox Triple Effect Gardiens Ascendants (Voltali)', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/177869_400w.jpg'),
  ('Pokébox Triple Effect Gardiens Ascendants (Aquali)', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/177870_400w.jpg'),
  ('Tripack Gardiens Ascendants (Lucanon)', 'Scellé', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/184339_400w.jpg'),
  ('Tripack Gardiens Ascendants (Boumata)', 'Scellé', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/184340_400w.jpg'),
  ('Blister Gardiens Ascendants (Floramantis)', 'Scellé', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/184341_400w.jpg'),
  ('Blister Gardiens Ascendants (Sucreine)', 'Scellé', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/184342_400w.jpg'),
  ('Coffret Challenge Solgaleo GX Gardiens Ascendants', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/218327_400w.jpg'),
  ('Coffret Challenge Lunala GX Gardiens Ascendants', 'Coffret', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/218328_400w.jpg'),
  ('Blister Gardiens Ascendants (Nostenfer)', 'Scellé', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/242963_400w.jpg'),
  ('Blister Gardiens Ascendants (Persian d''Alola)', 'Scellé', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/242964_400w.jpg'),
  ('Booster sleeved Gardiens Ascendants', 'Booster', 'Gardiens Ascendants', 'https://tcgplayer-cdn.tcgplayer.com/product/616825_400w.jpg'),
  ('Display Soleil et Lune', 'Display', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/126048_400w.jpg'),
  ('Tripack Base Set Soleil et Lune (Togedemaru)', 'Scellé', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/126052_400w.jpg'),
  ('Tripack Base Set Soleil et Lune (Flamiaou)', 'Scellé', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/126054_400w.jpg'),
  ('ETB Soleil et Lune (Solgaleo)', 'ETB', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/126089_400w.jpg'),
  ('ETB Soleil et Lune (Lunala)', 'ETB', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/126091_400w.jpg'),
  ('Deck à thème Base Set Soleil et Lune « Forest Shadow » (Archéduc)', 'Scellé', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/126172_400w.jpg'),
  ('Deck à thème Base Set Soleil et Lune « Roaring Heat » (Félinferno)', 'Scellé', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/126173_400w.jpg'),
  ('Deck à thème Base Set Soleil et Lune « Bright Tide » (Oratoria)', 'Scellé', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/126174_400w.jpg'),
  ('Pokébox Légendes de Alola Soleil et Lune (Solgaleo GX)', 'Coffret', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/129309_400w.jpg'),
  ('Pokébox Légendes de Alola Soleil et Lune (Lunala GX)', 'Coffret', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/129310_400w.jpg'),
  ('Booster Soleil et Lune', 'Booster', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/129385_400w.jpg'),
  ('Coffret pin''s Mimiqui Soleil et Lune', 'Coffret', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/129895_400w.jpg'),
  ('Coffret Premium Méga-Camérupt EX Soleil et Lune', 'Coffret', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/129896_400w.jpg'),
  ('Coffret Premium Méga-Sharpedo EX Soleil et Lune', 'Coffret', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/129897_400w.jpg'),
  ('Coffret Lougaroc GX Soleil et Lune', 'Coffret', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/131865_400w.jpg'),
  ('Coffret Hyporoi EX Soleil et Lune', 'Coffret', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/131867_400w.jpg'),
  ('Coffret Cizayox EX Soleil et Lune', 'Coffret', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/131870_400w.jpg'),
  ('Coffret pin''s Legacy Evolution Soleil et Lune', 'Coffret', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/148381_400w.jpg'),
  ('Kit Avant-Première Soleil et Lune', 'Coffret', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/206409_400w.jpg'),
  ('Coffret Challenge Félinferno GX Soleil et Lune', 'Coffret', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/209655_400w.jpg'),
  ('Coffret Challenge Archéduc GX Soleil et Lune', 'Coffret', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/230425_400w.jpg'),
  ('Blister Soleil et Lune (Rocabot)', 'Scellé', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/231689_400w.jpg'),
  ('Blister Soleil et Lune (Picassaut)', 'Scellé', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/231690_400w.jpg'),
  ('Coffret Challenge GX Soleil et Lune (Félinferno)', 'Coffret', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/244313_400w.jpg'),
  ('Coffret Challenge GX Soleil et Lune (Archéduc)', 'Coffret', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/244314_400w.jpg'),
  ('Coffre du dresseur Spring 2017 Tin Soleil et Lune', 'Coffret', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/267958_400w.jpg'),
  ('Coffret pin''s Zygarde Complete Forme Soleil et Lune', 'Coffret', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/455776_400w.jpg'),
  ('Coffret Challenge Oratoria GX Soleil et Lune', 'Coffret', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/656924_400w.jpg'),
  ('Coffret Challenge GX Soleil et Lune (Oratoria)', 'Coffret', 'Soleil et Lune', 'https://tcgplayer-cdn.tcgplayer.com/product/656996_400w.jpg'),
  ('Display Évolutions', 'Display', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/123446_400w.jpg'),
  ('ETB Évolutions (Méga-Dracaufeu Y)', 'ETB', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/123447_400w.jpg'),
  ('ETB Évolutions (Méga-Tortank)', 'ETB', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/123448_400w.jpg'),
  ('Deck à thème Évolutions « Pikachu Power » (Pikachu)', 'Scellé', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/123449_400w.jpg'),
  ('Deck à thème Évolutions « Mewtwo Mayhem » (Mewtwo)', 'Scellé', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/123450_400w.jpg'),
  ('Coffret Premium Méga-Dardargnan EX Évolutions', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/125563_400w.jpg'),
  ('Coffret Dracaufeu EX Évolutions', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/125731_400w.jpg'),
  ('Coffret Kangourex EX Évolutions', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/125732_400w.jpg'),
  ('Coffret Ectoplasma EX Évolutions', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/125733_400w.jpg'),
  ('Coffret Dracolosse EX Évolutions', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/125734_400w.jpg'),
  ('Coffret Mewtwo EX Évolutions', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/125735_400w.jpg'),
  ('Coffret Ronflex GX Évolutions', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/125736_400w.jpg'),
  ('Coffret Premium Méga-Drattak EX Évolutions', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/125737_400w.jpg'),
  ('Coffret Premium Méga-Carchacrok EX Évolutions', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/125738_400w.jpg'),
  ('Coffret Alola Évolutions (Solgaleo)', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/125739_400w.jpg'),
  ('Coffret Alola Évolutions (Lunala)', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/125740_400w.jpg'),
  ('Kit Avant-Première Évolutions', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/125741_400w.jpg'),
  ('Coffret BREAK Evolution Évolutions (Arcanin)', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/126570_400w.jpg'),
  ('Coffret Pokémon fabuleux Évolutions (Magearna)', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/127179_400w.jpg'),
  ('Coffret Pokémon fabuleux Évolutions (Volcanion)', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/127180_400w.jpg'),
  ('Booster Évolutions', 'Booster', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/129907_400w.jpg'),
  ('Coffre du dresseur Autumn 2016 Évolutions', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/169636_400w.jpg'),
  ('Coffret Kanto Power Évolutions (Mewtwo EX/Flagadoss EX)', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/222988_400w.jpg'),
  ('Coffret Kanto Power Évolutions (Dracolosse EX/Roucarnage EX)', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/222989_400w.jpg'),
  ('Tripack Évolutions (Roussil)', 'Scellé', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/224945_400w.jpg'),
  ('Tripack Évolutions (Black Kyurem)', 'Scellé', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/224946_400w.jpg'),
  ('Coffret pin''s Évolutions (Méga-Tortank)', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/229351_400w.jpg'),
  ('Coffret pin''s Évolutions (Méga-Florizarre)', 'Coffret', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/229352_400w.jpg'),
  ('Booster sleeved Évolutions', 'Booster', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/272648_400w.jpg'),
  ('Blister Évolutions (Amphinobi)', 'Scellé', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/603422_400w.jpg'),
  ('Blister Évolutions (Smogogo)', 'Scellé', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/603423_400w.jpg'),
  ('Mini booster Évolutions', 'Booster', 'Évolutions', 'https://tcgplayer-cdn.tcgplayer.com/product/686507_400w.jpg'),
  ('Display Offensive Vapeur', 'Display', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/120076_400w.jpg'),
  ('ETB Offensive Vapeur', 'ETB', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/120697_400w.jpg'),
  ('Deck à thème Offensive Vapeur « Gears of Fire » (Volcanion)', 'Scellé', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/120698_400w.jpg'),
  ('Deck à thème Offensive Vapeur « Ring of Lightning » (Hoopa)', 'Scellé', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/120699_400w.jpg'),
  ('Blister Offensive Vapeur (Lucario)', 'Scellé', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/120702_400w.jpg'),
  ('Blister Offensive Vapeur (Floette)', 'Scellé', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/120703_400w.jpg'),
  ('Tripack Offensive Vapeur (Créfadet)', 'Scellé', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/120704_400w.jpg'),
  ('Tripack Offensive Vapeur (Rayquaza)', 'Scellé', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/120705_400w.jpg'),
  ('Tripack pin''s Offensive Vapeur (Volcanion)', 'Scellé', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/120706_400w.jpg'),
  ('Tripack pin''s Offensive Vapeur (chromatique Méga-Gardevoir)', 'Scellé', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/120707_400w.jpg'),
  ('Kit Avant-Première Offensive Vapeur', 'Coffret', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/121393_400w.jpg'),
  ('Deck de combat Keldeo EX vs Rayquaza EX Offensive Vapeur', 'Scellé', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/123439_400w.jpg'),
  ('Pokébox Battle Heart Offensive Vapeur (Magearna EX)', 'Coffret', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/123440_400w.jpg'),
  ('Pokébox Battle Heart Offensive Vapeur (Pikachu EX)', 'Coffret', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/123441_400w.jpg'),
  ('Pokébox Battle Heart Offensive Vapeur (Volcanion EX)', 'Coffret', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/123442_400w.jpg'),
  ('Booster Offensive Vapeur', 'Booster', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/130013_400w.jpg'),
  ('Deck de combat Offensive Vapeur (Artikodin)', 'Scellé', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/177155_400w.jpg'),
  ('Deck de combat Offensive Vapeur (Sulfura)', 'Scellé', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/177156_400w.jpg'),
  ('Deck de combat Offensive Vapeur (Électhor)', 'Scellé', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/177157_400w.jpg'),
  ('Coffret Méga-Léviator Offensive Vapeur', 'Coffret', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/177529_400w.jpg'),
  ('Booster sleeved Offensive Vapeur', 'Booster', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/268448_400w.jpg'),
  ('Coffret Challenge Hoopa EX Offensive Vapeur', 'Coffret', 'Offensive Vapeur', 'https://tcgplayer-cdn.tcgplayer.com/product/693146_400w.jpg'),
  ('Kit du Dresseur XY (Pikachu Libre & Suicune)', 'Scellé', 'Kit du Dresseur XY (Pikachu Catcheur)', 'https://tcgplayer-cdn.tcgplayer.com/product/118797_400w.jpg'),
  ('Display Impact des Destins', 'Display', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/117478_400w.jpg'),
  ('Deck à thème Impact des Destins « Sky Guardian » (Lugia)', 'Scellé', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/117479_400w.jpg'),
  ('Deck à thème Impact des Destins « Battle Ruler » (Zygarde)', 'Scellé', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/117480_400w.jpg'),
  ('ETB Impact des Destins', 'ETB', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/118331_400w.jpg'),
  ('Tripack pin''s Impact des Destins (Méga-Alakazam)', 'Scellé', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/118332_400w.jpg'),
  ('Tripack pin''s Impact des Destins (Zygarde)', 'Scellé', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/118333_400w.jpg'),
  ('Kit Avant-Première Impact des Destins', 'Coffret', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/118334_400w.jpg'),
  ('Coffret Premium Méga-Mysdibule EX Impact des Destins', 'Coffret', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/118335_400w.jpg'),
  ('Coffret Ash-Amphinobi EX Impact des Destins', 'Coffret', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/118336_400w.jpg'),
  ('Blister Impact des Destins (Flamajou)', 'Scellé', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/118337_400w.jpg'),
  ('Blister Impact des Destins (Fantominus)', 'Scellé', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/118338_400w.jpg'),
  ('Tripack Impact des Destins (Grenousse)', 'Scellé', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/118339_400w.jpg'),
  ('Tripack Impact des Destins (Prismillon)', 'Scellé', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/118340_400w.jpg'),
  ('Coffret Zygarde Impact des Destins', 'Coffret', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/121391_400w.jpg'),
  ('Coffret BREAK Evolution Impact des Destins (Ho-oh and Lugia)', 'Coffret', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/121392_400w.jpg'),
  ('Pokébox chromatique Kalos Impact des Destins (Xerneas EX)', 'Coffret', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/121394_400w.jpg'),
  ('Pokébox chromatique Kalos Impact des Destins (Yveltal EX)', 'Coffret', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/121395_400w.jpg'),
  ('Pokébox chromatique Kalos Impact des Destins (Zygarde EX)', 'Coffret', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/121396_400w.jpg'),
  ('Booster Impact des Destins', 'Booster', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/168114_400w.jpg'),
  ('Booster sleeved Impact des Destins (Méga-Alakazam)', 'Booster', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/504697_400w.jpg'),
  ('Booster sleeved Impact des Destins (Goupelin BREAK)', 'Booster', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/504698_400w.jpg'),
  ('Booster sleeved Impact des Destins (Lugia BREAK)', 'Booster', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/504699_400w.jpg'),
  ('Booster sleeved Impact des Destins (Zygarde)', 'Booster', 'Impact des Destins', 'https://tcgplayer-cdn.tcgplayer.com/product/504700_400w.jpg'),
  ('Coffret Pokémon fabuleux Générations (Mew)', 'Coffret', 'Générations', 'https://tcgplayer-cdn.tcgplayer.com/product/113774_400w.jpg'),
  ('Coffret Pokémon fabuleux Générations (Celebi)', 'Coffret', 'Générations', 'https://tcgplayer-cdn.tcgplayer.com/product/114525_400w.jpg'),
  ('Coffret Red & Blue Générations (Dracaufeu EX)', 'Coffret', 'Générations', 'https://tcgplayer-cdn.tcgplayer.com/product/115598_400w.jpg'),
  ('Coffret Pokémon fabuleux Générations (Jirachi)', 'Coffret', 'Générations', 'https://tcgplayer-cdn.tcgplayer.com/product/116999_400w.jpg'),
  ('Coffret Pokémon fabuleux Générations (Darkrai)', 'Coffret', 'Générations', 'https://tcgplayer-cdn.tcgplayer.com/product/118342_400w.jpg'),
  ('Coffret Red & Blue Générations (Tortank EX)', 'Coffret', 'Générations', 'https://tcgplayer-cdn.tcgplayer.com/product/118795_400w.jpg'),
  ('Coffret Pokémon fabuleux Générations (Manaphy)', 'Coffret', 'Générations', 'https://tcgplayer-cdn.tcgplayer.com/product/118796_400w.jpg'),
  ('Coffret Pokémon fabuleux Générations (Shaymin)', 'Coffret', 'Générations', 'https://tcgplayer-cdn.tcgplayer.com/product/120114_400w.jpg'),
  ('Coffret Red & Blue Générations (Florizarre EX)', 'Coffret', 'Générations', 'https://tcgplayer-cdn.tcgplayer.com/product/120700_400w.jpg'),
  ('Coffret Pokémon fabuleux Générations (Arceus)', 'Coffret', 'Générations', 'https://tcgplayer-cdn.tcgplayer.com/product/121363_400w.jpg'),
  ('Coffret Red & Blue Générations (Pikachu EX)', 'Coffret', 'Générations', 'https://tcgplayer-cdn.tcgplayer.com/product/123432_400w.jpg'),
  ('Coffret Pokémon fabuleux Générations (Victini)', 'Coffret', 'Générations', 'https://tcgplayer-cdn.tcgplayer.com/product/123433_400w.jpg'),
  ('Coffret Pokémon fabuleux Générations (Keldeo)', 'Coffret', 'Générations', 'https://tcgplayer-cdn.tcgplayer.com/product/123740_400w.jpg'),
  ('ETB Générations', 'ETB', 'Générations', 'https://tcgplayer-cdn.tcgplayer.com/product/123741_400w.jpg'),
  ('Coffret Pokémon fabuleux Générations (Meloetta)', 'Coffret', 'Générations', 'https://tcgplayer-cdn.tcgplayer.com/product/126568_400w.jpg'),
  ('Coffret Pokémon fabuleux Générations (Genesect)', 'Coffret', 'Générations', 'https://tcgplayer-cdn.tcgplayer.com/product/126569_400w.jpg'),
  ('Coffret Super-Premium Générations (Mew & Mewtwo)', 'Coffret', 'Générations', 'https://tcgplayer-cdn.tcgplayer.com/product/147223_400w.jpg'),
  ('Booster Générations', 'Booster', 'Générations', 'https://tcgplayer-cdn.tcgplayer.com/product/187238_400w.jpg'),
  ('Display Rupture TURBO', 'Display', 'Rupture TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/111278_400w.jpg'),
  ('Booster Rupture TURBO', 'Booster', 'Rupture TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/111279_400w.jpg'),
  ('ETB Rupture TURBO', 'ETB', 'Rupture TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/111280_400w.jpg'),
  ('Deck à thème Rupture TURBO « Wave Slasher » (Amphinobi)', 'Scellé', 'Rupture TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/113530_400w.jpg'),
  ('Deck à thème Rupture TURBO « Electric Eye » (Luxray)', 'Scellé', 'Rupture TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/113531_400w.jpg'),
  ('Tripack pin''s Rupture TURBO (chromatique Méga-Léviator)', 'Scellé', 'Rupture TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/117268_400w.jpg'),
  ('Tripack pin''s Rupture TURBO (Méga-Cizayox)', 'Scellé', 'Rupture TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/117269_400w.jpg'),
  ('Blister Rupture TURBO (Trioxhydre)', 'Scellé', 'Rupture TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/117270_400w.jpg'),
  ('Blister Rupture TURBO (Pikachu)', 'Scellé', 'Rupture TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/117271_400w.jpg'),
  ('Tripack Rupture TURBO (Némélios)', 'Scellé', 'Rupture TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/117272_400w.jpg'),
  ('Tripack Rupture TURBO (Noctali)', 'Scellé', 'Rupture TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/117273_400w.jpg'),
  ('Coffret chromatique Méga-Léviator Rupture TURBO', 'Coffret', 'Rupture TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/117279_400w.jpg'),
  ('Pokébox Triple Power Rupture TURBO (Mewtwo EX)', 'Coffret', 'Rupture TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/117698_400w.jpg'),
  ('Pokébox Triple Power Rupture TURBO (Mackogneur EX)', 'Coffret', 'Rupture TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/117699_400w.jpg'),
  ('Pokébox Triple Power Rupture TURBO (chromatique Léviator EX)', 'Coffret', 'Rupture TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/117700_400w.jpg'),
  ('Booster sleeved Rupture TURBO', 'Booster', 'Rupture TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/542096_400w.jpg'),
  ('Display Impulsion TURBO', 'Display', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/107101_400w.jpg'),
  ('Deck à thème Impulsion TURBO « Burning Spark » (Raichu)', 'Scellé', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/107102_400w.jpg'),
  ('Deck à thème Impulsion TURBO « Night Striker » (Bruyverne)', 'Scellé', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/107103_400w.jpg'),
  ('Coffret Premium Méga-Braségali EX Impulsion TURBO', 'Coffret', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/107104_400w.jpg'),
  ('Coffret Premium Méga-Laggron EX Impulsion TURBO', 'Coffret', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/107105_400w.jpg'),
  ('ETB Impulsion TURBO (Mewtwo X)', 'ETB', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/107106_400w.jpg'),
  ('ETB Impulsion TURBO (Mewtwo Y)', 'ETB', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/107107_400w.jpg'),
  ('Coffre du dresseur Impulsion TURBO', 'Coffret', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/107109_400w.jpg'),
  ('Méga-Evolution 3 Pin Blister Impulsion TURBO', 'Scellé', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/107111_400w.jpg'),
  ('Tripack pin''s Impulsion TURBO (Méga-Mewtwo X)', 'Scellé', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/107112_400w.jpg'),
  ('Tripack pin''s Impulsion TURBO (Méga-Mewtwo Y)', 'Scellé', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/107113_400w.jpg'),
  ('Coffret Pikachu EX Legendary Impulsion TURBO', 'Coffret', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/107114_400w.jpg'),
  ('Coffret Hoopa EX Legendary Impulsion TURBO', 'Coffret', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/107115_400w.jpg'),
  ('Coffret Méga-Mewtwo Impulsion TURBO (Méga-Mewtwo X)', 'Coffret', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/107118_400w.jpg'),
  ('Coffret Méga-Mewtwo Impulsion TURBO (Méga-Mewtwo Y)', 'Coffret', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/107119_400w.jpg'),
  ('Booster Impulsion TURBO', 'Booster', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/107666_400w.jpg'),
  ('Tripack Impulsion TURBO (Ténéfix)', 'Scellé', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/108635_400w.jpg'),
  ('Tripack Impulsion TURBO (Celebi)', 'Scellé', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/108636_400w.jpg'),
  ('Blister Impulsion TURBO (Jirachi)', 'Scellé', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/108637_400w.jpg'),
  ('Blister Impulsion TURBO (Brutalibré)', 'Scellé', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/108638_400w.jpg'),
  ('Coffret Break Evolution Impulsion TURBO (Pingoléon)', 'Coffret', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/117274_400w.jpg'),
  ('Tripack pin''s Impulsion TURBO (Méga-Braségali)', 'Scellé', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/117275_400w.jpg'),
  ('Tripack pin''s Impulsion TURBO (Méga-Laggron)', 'Scellé', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/117276_400w.jpg'),
  ('Coffret Premium Méga-Ptéra EX Impulsion TURBO', 'Coffret', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/117277_400w.jpg'),
  ('Coffret Dragmara EX Impulsion TURBO', 'Coffret', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/117278_400w.jpg'),
  ('Tripack Impulsion TURBO (Yveltal)', 'Scellé', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/228154_400w.jpg'),
  ('Tripack Impulsion TURBO (Xerneas)', 'Scellé', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/228155_400w.jpg'),
  ('Coffret pin''s Impulsion TURBO (Zoroark)', 'Coffret', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/229477_400w.jpg'),
  ('Booster sleeved Impulsion TURBO', 'Booster', 'Impulsion TURBO', 'https://tcgplayer-cdn.tcgplayer.com/product/550675_400w.jpg'),
  ('Kit du Dresseur XY (Latias & Latios)', 'Scellé', 'Kit du Dresseur XY (Latias)', 'https://tcgplayer-cdn.tcgplayer.com/product/98317_400w.jpg'),
  ('Display Origines Antiques', 'Display', 'Origines Antiques', 'https://tcgplayer-cdn.tcgplayer.com/product/100489_400w.jpg'),
  ('Booster Origines Antiques', 'Booster', 'Origines Antiques', 'https://tcgplayer-cdn.tcgplayer.com/product/100490_400w.jpg'),
  ('Deck à thème Origines Antiques « Iron Tide » (Métalosse)', 'Scellé', 'Origines Antiques', 'https://tcgplayer-cdn.tcgplayer.com/product/100491_400w.jpg'),
  ('Deck à thème Origines Antiques « Stone Heart » (Regirock)', 'Scellé', 'Origines Antiques', 'https://tcgplayer-cdn.tcgplayer.com/product/100492_400w.jpg'),
  ('Tripack Origines Antiques (Sepiatroce)', 'Scellé', 'Origines Antiques', 'https://tcgplayer-cdn.tcgplayer.com/product/100493_400w.jpg'),
  ('Tripack Origines Antiques (Drattak)', 'Scellé', 'Origines Antiques', 'https://tcgplayer-cdn.tcgplayer.com/product/100494_400w.jpg'),
  ('ETB Origines Antiques', 'ETB', 'Origines Antiques', 'https://tcgplayer-cdn.tcgplayer.com/product/100495_400w.jpg'),
  ('Coffret chromatique Rayquaza EX Origines Antiques', 'Coffret', 'Origines Antiques', 'https://tcgplayer-cdn.tcgplayer.com/product/103462_400w.jpg'),
  ('Coffret Rexillius EX Origines Antiques', 'Coffret', 'Origines Antiques', 'https://tcgplayer-cdn.tcgplayer.com/product/104379_400w.jpg'),
  ('Tripack pin''s Origines Antiques (chromatique Méga-Rayquaza Pin)', 'Scellé', 'Origines Antiques', 'https://tcgplayer-cdn.tcgplayer.com/product/104380_400w.jpg'),
  ('Tripack pin''s Origines Antiques (Méga-Tyranocif Pin)', 'Scellé', 'Origines Antiques', 'https://tcgplayer-cdn.tcgplayer.com/product/104381_400w.jpg'),
  ('Pokébox Powers Beyond Origines Antiques (Latios EX)', 'Coffret', 'Origines Antiques', 'https://tcgplayer-cdn.tcgplayer.com/product/106211_400w.jpg'),
  ('Pokébox Powers Beyond Origines Antiques (Rayquaza EX)', 'Coffret', 'Origines Antiques', 'https://tcgplayer-cdn.tcgplayer.com/product/106212_400w.jpg'),
  ('Pokébox Powers Beyond Origines Antiques (Hoopa EX)', 'Coffret', 'Origines Antiques', 'https://tcgplayer-cdn.tcgplayer.com/product/106213_400w.jpg'),
  ('Blister Origines Antiques (Leuphorie)', 'Scellé', 'Origines Antiques', 'https://tcgplayer-cdn.tcgplayer.com/product/106214_400w.jpg'),
  ('Blister Origines Antiques (Rapasdepic)', 'Scellé', 'Origines Antiques', 'https://tcgplayer-cdn.tcgplayer.com/product/106215_400w.jpg'),
  ('Deck de combat Mewtwo EX vs Darkrai EX Origines Antiques', 'Scellé', 'Origines Antiques', 'https://tcgplayer-cdn.tcgplayer.com/product/106995_400w.jpg'),
  ('Kit du Dresseur XY (Scalproie & Grodoudou)', 'Scellé', 'Kit du Dresseur XY (Scalproie)', 'https://tcgplayer-cdn.tcgplayer.com/product/97792_400w.jpg'),
  ('Display Ciel Rugissant', 'Display', 'Ciel Rugissant', 'https://tcgplayer-cdn.tcgplayer.com/product/98026_400w.jpg'),
  ('ETB Ciel Rugissant', 'ETB', 'Ciel Rugissant', 'https://tcgplayer-cdn.tcgplayer.com/product/98028_400w.jpg'),
  ('Deck à thème Ciel Rugissant « Aurora Blast » (Artikodin)', 'Scellé', 'Ciel Rugissant', 'https://tcgplayer-cdn.tcgplayer.com/product/98029_400w.jpg'),
  ('Deck à thème Ciel Rugissant « Storm Rider » (Électhor)', 'Scellé', 'Ciel Rugissant', 'https://tcgplayer-cdn.tcgplayer.com/product/98030_400w.jpg'),
  ('Tripack Ciel Rugissant (Pandarbare)', 'Scellé', 'Ciel Rugissant', 'https://tcgplayer-cdn.tcgplayer.com/product/98031_400w.jpg'),
  ('Tripack Ciel Rugissant (Regirock)', 'Scellé', 'Ciel Rugissant', 'https://tcgplayer-cdn.tcgplayer.com/product/98032_400w.jpg'),
  ('Tripack pin''s Méga-Evolution Ciel Rugissant (Rayquaza)', 'Scellé', 'Ciel Rugissant', 'https://tcgplayer-cdn.tcgplayer.com/product/99149_400w.jpg'),
  ('Tripack pin''s Méga-Evolution Ciel Rugissant (Latios)', 'Scellé', 'Ciel Rugissant', 'https://tcgplayer-cdn.tcgplayer.com/product/99150_400w.jpg'),
  ('Coffret Premium Méga-Absol EX Ciel Rugissant', 'Coffret', 'Ciel Rugissant', 'https://tcgplayer-cdn.tcgplayer.com/product/99151_400w.jpg'),
  ('Pokébox Hoenn Power Ciel Rugissant (Jungko)', 'Coffret', 'Ciel Rugissant', 'https://tcgplayer-cdn.tcgplayer.com/product/100496_400w.jpg'),
  ('Pokébox Hoenn Power Ciel Rugissant (Braségali)', 'Coffret', 'Ciel Rugissant', 'https://tcgplayer-cdn.tcgplayer.com/product/100497_400w.jpg'),
  ('Pokébox Hoenn Power Ciel Rugissant (Laggron)', 'Coffret', 'Ciel Rugissant', 'https://tcgplayer-cdn.tcgplayer.com/product/100498_400w.jpg'),
  ('Coffret Rayquaza EX Ciel Rugissant', 'Coffret', 'Ciel Rugissant', 'https://tcgplayer-cdn.tcgplayer.com/product/100499_400w.jpg'),
  ('Coffret Méga-Rayquaza Ciel Rugissant', 'Coffret', 'Ciel Rugissant', 'https://tcgplayer-cdn.tcgplayer.com/product/100500_400w.jpg'),
  ('Tripack pin''s Dracolosse Ciel Rugissant', 'Scellé', 'Ciel Rugissant', 'https://tcgplayer-cdn.tcgplayer.com/product/100501_400w.jpg'),
  ('Coffret Méga-Latios Ciel Rugissant', 'Coffret', 'Ciel Rugissant', 'https://tcgplayer-cdn.tcgplayer.com/product/100502_400w.jpg'),
  ('Booster Ciel Rugissant', 'Booster', 'Ciel Rugissant', 'https://tcgplayer-cdn.tcgplayer.com/product/129906_400w.jpg'),
  ('Booster sleeved Ciel Rugissant', 'Booster', 'Ciel Rugissant', 'https://tcgplayer-cdn.tcgplayer.com/product/697502_400w.jpg'),
  ('Team Magma Blister Double Danger', 'Scellé', 'Double Danger', 'https://tcgplayer-cdn.tcgplayer.com/product/97764_400w.jpg'),
  ('Team Aqua Blister Double Danger', 'Scellé', 'Double Danger', 'https://tcgplayer-cdn.tcgplayer.com/product/97765_400w.jpg'),
  ('Booster Double Danger', 'Booster', 'Double Danger', 'https://tcgplayer-cdn.tcgplayer.com/product/229226_400w.jpg'),
  ('Display Primo-Choc', 'Display', 'Primo-Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/97750_400w.jpg'),
  ('Booster Primo-Choc', 'Booster', 'Primo-Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/97751_400w.jpg'),
  ('Deck à thème Primo-Choc « Ocean''s Core » (Kyogre)', 'Scellé', 'Primo-Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/97752_400w.jpg'),
  ('Deck à thème Primo-Choc « Earth''s Pulse » (Groudon)', 'Scellé', 'Primo-Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/97753_400w.jpg'),
  ('Coffret Primal Kyogre Primo-Choc', 'Coffret', 'Primo-Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/97754_400w.jpg'),
  ('Coffret Primal Groudon Primo-Choc', 'Coffret', 'Primo-Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/97755_400w.jpg'),
  ('Pokébox Légende de Hoenn Primo-Choc (Kyogre EX)', 'Coffret', 'Primo-Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/97756_400w.jpg'),
  ('Pokébox Légende de Hoenn Primo-Choc (Groudon EX)', 'Coffret', 'Primo-Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/97757_400w.jpg'),
  ('Tripack Primo-Choc (Métamorph)', 'Scellé', 'Primo-Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/97758_400w.jpg'),
  ('Tripack Primo-Choc (Couafarel)', 'Scellé', 'Primo-Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/97759_400w.jpg'),
  ('Blister Primo-Choc (Rhinastoc)', 'Scellé', 'Primo-Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/97760_400w.jpg'),
  ('Blister Primo-Choc (Zoroark)', 'Scellé', 'Primo-Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/97761_400w.jpg'),
  ('ETB Primo-Choc (Groudon)', 'ETB', 'Primo-Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/97762_400w.jpg'),
  ('ETB Primo-Choc (Kyogre)', 'ETB', 'Primo-Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/97763_400w.jpg'),
  ('Coffret Libégon EX Primo-Choc', 'Coffret', 'Primo-Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/97820_400w.jpg'),
  ('Booster sleeved Primo-Choc', 'Booster', 'Primo-Choc', 'https://tcgplayer-cdn.tcgplayer.com/product/546608_400w.jpg'),
  ('Booster Vigueur Spectrale', 'Booster', 'Vigueur Spectrale', 'https://tcgplayer-cdn.tcgplayer.com/product/94622_400w.jpg'),
  ('Display Vigueur Spectrale', 'Display', 'Vigueur Spectrale', 'https://tcgplayer-cdn.tcgplayer.com/product/94623_400w.jpg'),
  ('Deck à thème Vigueur Spectrale « Burning Winds » (Flambusard)', 'Scellé', 'Vigueur Spectrale', 'https://tcgplayer-cdn.tcgplayer.com/product/94624_400w.jpg'),
  ('Deck à thème Vigueur Spectrale « Bolt Twister » (Mygavolt)', 'Scellé', 'Vigueur Spectrale', 'https://tcgplayer-cdn.tcgplayer.com/product/94625_400w.jpg'),
  ('Tripack Vigueur Spectrale (Tengalice)', 'Scellé', 'Vigueur Spectrale', 'https://tcgplayer-cdn.tcgplayer.com/product/97784_400w.jpg'),
  ('Tripack Vigueur Spectrale (Darkrai)', 'Scellé', 'Vigueur Spectrale', 'https://tcgplayer-cdn.tcgplayer.com/product/97785_400w.jpg'),
  ('ETB Vigueur Spectrale', 'ETB', 'Vigueur Spectrale', 'https://tcgplayer-cdn.tcgplayer.com/product/97786_400w.jpg'),
  ('Blister Vigueur Spectrale (Amphinobi)', 'Scellé', 'Vigueur Spectrale', 'https://tcgplayer-cdn.tcgplayer.com/product/97787_400w.jpg'),
  ('Coffre du dresseur Vigueur Spectrale', 'Coffret', 'Vigueur Spectrale', 'https://tcgplayer-cdn.tcgplayer.com/product/97788_400w.jpg'),
  ('Coffret Hoenn Vigueur Spectrale (Primal Groudon EX)', 'Coffret', 'Vigueur Spectrale', 'https://tcgplayer-cdn.tcgplayer.com/product/97789_400w.jpg'),
  ('Coffret Hoenn Vigueur Spectrale (Primal Kyogre EX)', 'Coffret', 'Vigueur Spectrale', 'https://tcgplayer-cdn.tcgplayer.com/product/97790_400w.jpg'),
  ('Coffret Premium Méga-Métalosse EX Vigueur Spectrale', 'Coffret', 'Vigueur Spectrale', 'https://tcgplayer-cdn.tcgplayer.com/product/97791_400w.jpg'),
  ('Coffret Premium Méga-Diancie EX Vigueur Spectrale', 'Coffret', 'Vigueur Spectrale', 'https://tcgplayer-cdn.tcgplayer.com/product/97793_400w.jpg'),
  ('Coffret Gallame EX Vigueur Spectrale', 'Coffret', 'Vigueur Spectrale', 'https://tcgplayer-cdn.tcgplayer.com/product/97794_400w.jpg'),
  ('Tripack pin''s Vigueur Spectrale (Méga-Ectoplasma)', 'Scellé', 'Vigueur Spectrale', 'https://tcgplayer-cdn.tcgplayer.com/product/97795_400w.jpg'),
  ('Tripack pin''s Vigueur Spectrale (Méga-Kangourex)', 'Scellé', 'Vigueur Spectrale', 'https://tcgplayer-cdn.tcgplayer.com/product/97796_400w.jpg'),
  ('Blister Vigueur Spectrale (Flambusard)', 'Scellé', 'Vigueur Spectrale', 'https://tcgplayer-cdn.tcgplayer.com/product/177867_400w.jpg'),
  ('Booster sleeved Vigueur Spectrale', 'Booster', 'Vigueur Spectrale', 'https://tcgplayer-cdn.tcgplayer.com/product/550676_400w.jpg'),
  ('Display Poings Furieux', 'Display', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/92168_400w.jpg'),
  ('Booster Poings Furieux', 'Booster', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/92169_400w.jpg'),
  ('Deck à thème Poings Furieux « Dark Hammer » (Pandarbare)', 'Scellé', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/92217_400w.jpg'),
  ('Deck à thème Poings Furieux « Enchanted Echo » (Nymphali)', 'Scellé', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/92218_400w.jpg'),
  ('ETB Poings Furieux', 'ETB', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/95284_400w.jpg'),
  ('Coffret Méga-Dracaufeu X Poings Furieux', 'Coffret', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/97766_400w.jpg'),
  ('Coffret Méga-Dracaufeu Y Poings Furieux', 'Coffret', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/97767_400w.jpg'),
  ('Tripack Poings Furieux (Cupcanaille)', 'Scellé', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/97768_400w.jpg'),
  ('Tripack Poings Furieux (Desséliande)', 'Scellé', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/97769_400w.jpg'),
  ('Blister Poings Furieux (Chevroum)', 'Scellé', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/97770_400w.jpg'),
  ('Blister Poings Furieux (Zoroark)', 'Scellé', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/97771_400w.jpg'),
  ('Duopack Poings Furieux (Unova Trio)', 'Scellé', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/97772_400w.jpg'),
  ('Duopack Poings Furieux (Noctunoir)', 'Scellé', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/97773_400w.jpg'),
  ('Coffret Ancient Power Poings Furieux', 'Coffret', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/97774_400w.jpg'),
  ('Coffret Méga-Lucario Poings Furieux', 'Coffret', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/97775_400w.jpg'),
  ('Pokébox EX Power Trio Poings Furieux (Florizarre EX)', 'Coffret', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/97776_400w.jpg'),
  ('Pokébox EX Power Trio Poings Furieux (Dracaufeu EX)', 'Coffret', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/97777_400w.jpg'),
  ('Pokébox EX Power Trio Poings Furieux (Tortank EX)', 'Coffret', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/97778_400w.jpg'),
  ('Deck de combat Xerneas vs Yveltal Poings Furieux', 'Scellé', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/97779_400w.jpg'),
  ('Coffret K.O. Poings Furieux (Kanto)', 'Coffret', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/97780_400w.jpg'),
  ('Coffret K.O. Poings Furieux (Dragons)', 'Coffret', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/97781_400w.jpg'),
  ('Variety Blister Poings Furieux', 'Scellé', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/97782_400w.jpg'),
  ('Ectoplasma Spirit Link 2-pack Poings Furieux', 'Scellé', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/97783_400w.jpg'),
  ('Booster sleeved Poings Furieux', 'Booster', 'Poings Furieux', 'https://tcgplayer-cdn.tcgplayer.com/product/550673_400w.jpg'),
  ('Kit du Dresseur XY (Nymphali & Bruyverne)', 'Scellé', 'Kit du Dresseur XY (Nymphali)', 'https://tcgplayer-cdn.tcgplayer.com/product/97728_400w.jpg'),
  ('Display Étincelles', 'Display', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/91594_400w.jpg'),
  ('Booster Étincelles', 'Booster', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/91595_400w.jpg'),
  ('Deck à thème Étincelles « Brilliant Thunder » (Iguolta)', 'Scellé', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/91596_400w.jpg'),
  ('Deck à thème Étincelles « Mystic Typhoon » (Mistigrix)', 'Scellé', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/91597_400w.jpg'),
  ('Pokébox Kalos Power Étincelles (Blindépique EX)', 'Coffret', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/91605_400w.jpg'),
  ('Pokébox Kalos Power Étincelles (Goupelin Tin)', 'Coffret', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/91606_400w.jpg'),
  ('Pokébox Kalos Power Étincelles (Amphinobi)', 'Coffret', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/91607_400w.jpg'),
  ('Pokébox Kalos Power s Étincelles (Bundle of 3)', 'Coffret', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/91611_400w.jpg'),
  ('Coffret Dracaufeu Ex Étincelles', 'Coffret', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/91612_400w.jpg'),
  ('Tripack Étincelles (Tranchodon)', 'Scellé', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/97737_400w.jpg'),
  ('Tripack Étincelles (Mackogneur)', 'Scellé', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/97738_400w.jpg'),
  ('Blister Étincelles (Cabriolaine)', 'Scellé', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/97739_400w.jpg'),
  ('Blister Étincelles (Monorpale)', 'Scellé', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/97740_400w.jpg'),
  ('Coffret Némélios Étincelles', 'Coffret', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/97741_400w.jpg'),
  ('Coffret Crocorible EX Étincelles', 'Coffret', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/97742_400w.jpg'),
  ('Tripack pin''s Étincelles (Méga-Dracaufeu X)', 'Scellé', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/97744_400w.jpg'),
  ('Tripack pin''s Étincelles (Méga-Dracaufeu Y)', 'Scellé', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/97745_400w.jpg'),
  ('Tripack pin''s Étincelles (Méga-Lucario)', 'Scellé', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/97746_400w.jpg'),
  ('Coffre du dresseur Étincelles', 'Coffret', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/249164_400w.jpg'),
  ('Booster sleeved Étincelles', 'Booster', 'Étincelles', 'https://tcgplayer-cdn.tcgplayer.com/product/524332_400w.jpg'),
  ('Coffret Nymphali XY', 'Coffret', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/91598_400w.jpg'),
  ('Display XY', 'Display', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/91601_400w.jpg'),
  ('Booster XY', 'Booster', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/91602_400w.jpg'),
  ('Deck à thème XY « Resilient Life » (Xerneas)', 'Scellé', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/91603_400w.jpg'),
  ('Deck à thème XY « Destruction Rush » (Yveltal)', 'Scellé', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/91604_400w.jpg'),
  ('Tripack pin''s XY', 'Scellé', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97712_400w.jpg'),
  ('Coffret figurine Kalos Starter XY (Marisson Box)', 'Coffret', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97713_400w.jpg'),
  ('Coffret figurine Kalos Starter XY (Feunnec Box)', 'Coffret', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97714_400w.jpg'),
  ('Coffret figurine Kalos Starter XY (Grenousse Box)', 'Coffret', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97715_400w.jpg'),
  ('Tripack pin''s XY (Xerneas)', 'Scellé', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97722_400w.jpg'),
  ('Tripack pin''s XY (Yveltal)', 'Scellé', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97723_400w.jpg'),
  ('Coffret figurine Xerneas XY', 'Coffret', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97724_400w.jpg'),
  ('Coffret figurine Yveltal XY', 'Coffret', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97725_400w.jpg'),
  ('Pokébox Légende de Kalos XY (Xerneas EX)', 'Coffret', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97726_400w.jpg'),
  ('Pokébox Légende de Kalos XY (Yveltal EX)', 'Coffret', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97727_400w.jpg'),
  ('Coffret Carchacrok EX XY', 'Coffret', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97729_400w.jpg'),
  ('Duopack XY (Kanto Trio)', 'Scellé', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97732_400w.jpg'),
  ('Duopack XY (Dragon Trio)', 'Scellé', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97733_400w.jpg'),
  ('Tripack XY (Gallame)', 'Scellé', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97734_400w.jpg'),
  ('Tripack XY (Léviator)', 'Scellé', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97735_400w.jpg'),
  ('Blister XY (Drattak)', 'Scellé', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97736_400w.jpg'),
  ('Blister XY (Dracolosse)', 'Scellé', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97743_400w.jpg'),
  ('ETB XY (Xerneas)', 'ETB', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97747_400w.jpg'),
  ('ETB XY (Yveltal)', 'ETB', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/97748_400w.jpg'),
  ('Booster sleeved XY', 'Booster', 'XY', 'https://tcgplayer-cdn.tcgplayer.com/product/562107_400w.jpg'),
  ('Deck de démarrage Kalos Bienvenue à Kalos (Marisson)', 'Scellé', 'Bienvenue à Kalos', 'https://tcgplayer-cdn.tcgplayer.com/product/97716_400w.jpg'),
  ('Deck de démarrage Kalos Bienvenue à Kalos (Feunnec)', 'Scellé', 'Bienvenue à Kalos', 'https://tcgplayer-cdn.tcgplayer.com/product/97717_400w.jpg'),
  ('Deck de démarrage Kalos Bienvenue à Kalos (Grenousse)', 'Scellé', 'Bienvenue à Kalos', 'https://tcgplayer-cdn.tcgplayer.com/product/97718_400w.jpg'),
  ('Deck de démarrage Deluxe Kalos Bienvenue à Kalos (Grenousse)', 'Scellé', 'Bienvenue à Kalos', 'https://tcgplayer-cdn.tcgplayer.com/product/97719_400w.jpg'),
  ('Deck de démarrage Deluxe Kalos Bienvenue à Kalos (Feunnec)', 'Scellé', 'Bienvenue à Kalos', 'https://tcgplayer-cdn.tcgplayer.com/product/97720_400w.jpg'),
  ('Deck de démarrage Deluxe Kalos Bienvenue à Kalos (Marisson)', 'Scellé', 'Bienvenue à Kalos', 'https://tcgplayer-cdn.tcgplayer.com/product/97721_400w.jpg'),
  ('Display Explosion Plasma', 'Display', 'Explosion Plasma', 'https://tcgplayer-cdn.tcgplayer.com/product/98572_400w.jpg'),
  ('Booster Explosion Plasma', 'Booster', 'Explosion Plasma', 'https://tcgplayer-cdn.tcgplayer.com/product/98573_400w.jpg'),
  ('Pokébox Team Plasma Explosion Plasma (Lugia EX)', 'Coffret', 'Explosion Plasma', 'https://tcgplayer-cdn.tcgplayer.com/product/137095_400w.jpg'),
  ('Pokébox Team Plasma Explosion Plasma (Deoxys EX)', 'Coffret', 'Explosion Plasma', 'https://tcgplayer-cdn.tcgplayer.com/product/137096_400w.jpg'),
  ('Pokébox Team Plasma Explosion Plasma (Fulguris EX)', 'Coffret', 'Explosion Plasma', 'https://tcgplayer-cdn.tcgplayer.com/product/137097_400w.jpg'),
  ('Booster sleeved Explosion Plasma', 'Booster', 'Explosion Plasma', 'https://tcgplayer-cdn.tcgplayer.com/product/701595_400w.jpg'),
  ('Display Glaciation Plasma', 'Display', 'Glaciation Plasma', 'https://tcgplayer-cdn.tcgplayer.com/product/98516_400w.jpg'),
  ('Booster Glaciation Plasma', 'Booster', 'Glaciation Plasma', 'https://tcgplayer-cdn.tcgplayer.com/product/98517_400w.jpg'),
  ('Deck à thème Glaciation Plasma « Frost Ray » (Givrali)', 'Scellé', 'Glaciation Plasma', 'https://tcgplayer-cdn.tcgplayer.com/product/486243_400w.jpg'),
  ('Deck à thème Glaciation Plasma « Psy Crusher » (Phyllali)', 'Scellé', 'Glaciation Plasma', 'https://tcgplayer-cdn.tcgplayer.com/product/486245_400w.jpg'),
  ('Booster Tempête Plasma', 'Booster', 'Tempête Plasma', 'https://tcgplayer-cdn.tcgplayer.com/product/98526_400w.jpg'),
  ('Display Tempête Plasma', 'Display', 'Tempête Plasma', 'https://tcgplayer-cdn.tcgplayer.com/product/98527_400w.jpg'),
  ('Duopack Kanto Tempête Plasma (Starters)', 'Scellé', 'Tempête Plasma', 'https://tcgplayer-cdn.tcgplayer.com/product/99152_400w.jpg'),
  ('Duopack Kanto Tempête Plasma (Legendary Birds)', 'Scellé', 'Tempête Plasma', 'https://tcgplayer-cdn.tcgplayer.com/product/99153_400w.jpg'),
  ('Booster Frontières Franchies', 'Booster', 'Frontières Franchies', 'https://tcgplayer-cdn.tcgplayer.com/product/98554_400w.jpg'),
  ('Display Frontières Franchies', 'Display', 'Frontières Franchies', 'https://tcgplayer-cdn.tcgplayer.com/product/98555_400w.jpg'),
  ('Deck à thème Frontières Franchies « Ice Shock » (Black Kyurem)', 'Scellé', 'Frontières Franchies', 'https://tcgplayer-cdn.tcgplayer.com/product/208573_400w.jpg'),
  ('Deck à thème Frontières Franchies « Cold Fire » (White Kyurem)', 'Scellé', 'Frontières Franchies', 'https://tcgplayer-cdn.tcgplayer.com/product/208574_400w.jpg'),
  ('Tripack Coffre des Dragons', 'Scellé', 'Coffre des Dragons', 'https://tcgplayer-cdn.tcgplayer.com/product/98947_400w.jpg'),
  ('Booster Coffre des Dragons', 'Booster', 'Coffre des Dragons', 'https://tcgplayer-cdn.tcgplayer.com/product/98948_400w.jpg'),
  ('Display Dragons Exaltés', 'Display', 'Dragons Exaltés', 'https://tcgplayer-cdn.tcgplayer.com/product/98540_400w.jpg'),
  ('Booster Dragons Exaltés', 'Booster', 'Dragons Exaltés', 'https://tcgplayer-cdn.tcgplayer.com/product/98541_400w.jpg'),
  ('Display Explorateurs Obscurs', 'Display', 'Explorateurs Obscurs', 'https://tcgplayer-cdn.tcgplayer.com/product/98520_400w.jpg'),
  ('Booster Explorateurs Obscurs', 'Booster', 'Explorateurs Obscurs', 'https://tcgplayer-cdn.tcgplayer.com/product/98521_400w.jpg'),
  ('Tripack Explorateurs Obscurs (Luxray)', 'Scellé', 'Explorateurs Obscurs', 'https://tcgplayer-cdn.tcgplayer.com/product/477179_400w.jpg'),
  ('Tripack Explorateurs Obscurs (Crocorible)', 'Scellé', 'Explorateurs Obscurs', 'https://tcgplayer-cdn.tcgplayer.com/product/477180_400w.jpg'),
  ('Mini booster Explorateurs Obscurs', 'Booster', 'Explorateurs Obscurs', 'https://tcgplayer-cdn.tcgplayer.com/product/647766_400w.jpg'),
  ('Booster Destinées Futures', 'Booster', 'Destinées Futures', 'https://tcgplayer-cdn.tcgplayer.com/product/98538_400w.jpg'),
  ('Display Destinées Futures', 'Display', 'Destinées Futures', 'https://tcgplayer-cdn.tcgplayer.com/product/98539_400w.jpg'),
  ('Deck à thème Destinées Futures « Explosive Edge » (Reshiram)', 'Scellé', 'Destinées Futures', 'https://tcgplayer-cdn.tcgplayer.com/product/98633_400w.jpg'),
  ('Deck à thème Destinées Futures « Voltage Vortex » (Zekrom)', 'Scellé', 'Destinées Futures', 'https://tcgplayer-cdn.tcgplayer.com/product/98634_400w.jpg'),
  ('Coffret Mewtwo Destinées Futures', 'Coffret', 'Destinées Futures', 'https://tcgplayer-cdn.tcgplayer.com/product/98635_400w.jpg'),
  ('Pokébox EX Destinées Futures (Reshiram)', 'Coffret', 'Destinées Futures', 'https://tcgplayer-cdn.tcgplayer.com/product/98636_400w.jpg'),
  ('Pokébox EX Destinées Futures (Kyurem)', 'Coffret', 'Destinées Futures', 'https://tcgplayer-cdn.tcgplayer.com/product/98637_400w.jpg'),
  ('Pokébox EX Destinées Futures (Zekrom)', 'Coffret', 'Destinées Futures', 'https://tcgplayer-cdn.tcgplayer.com/product/98638_400w.jpg'),
  ('Coffret Forces of Nature Destinées Futures', 'Coffret', 'Destinées Futures', 'https://tcgplayer-cdn.tcgplayer.com/product/98639_400w.jpg'),
  ('Booster Nobles Victoires', 'Booster', 'Nobles Victoires', 'https://tcgplayer-cdn.tcgplayer.com/product/98570_400w.jpg'),
  ('Display Nobles Victoires', 'Display', 'Nobles Victoires', 'https://tcgplayer-cdn.tcgplayer.com/product/98571_400w.jpg'),
  ('Deck à thème Nobles Victoires « Fast Daze » (Limaspeed)', 'Scellé', 'Nobles Victoires', 'https://tcgplayer-cdn.tcgplayer.com/product/98626_400w.jpg'),
  ('Deck à thème Nobles Victoires « Furious Knights » (Lançargot)', 'Scellé', 'Nobles Victoires', 'https://tcgplayer-cdn.tcgplayer.com/product/98627_400w.jpg'),
  ('Coffret Challenge Prime Nobles Victoires (Mentali)', 'Coffret', 'Nobles Victoires', 'https://tcgplayer-cdn.tcgplayer.com/product/98628_400w.jpg'),
  ('Coffret Challenge Prime Nobles Victoires (Noctali)', 'Coffret', 'Nobles Victoires', 'https://tcgplayer-cdn.tcgplayer.com/product/98629_400w.jpg'),
  ('Coffret Challenge Prime Nobles Victoires (Mackogneur)', 'Coffret', 'Nobles Victoires', 'https://tcgplayer-cdn.tcgplayer.com/product/98630_400w.jpg'),
  ('Coffret Challenge Prime Nobles Victoires (Yanmega)', 'Coffret', 'Nobles Victoires', 'https://tcgplayer-cdn.tcgplayer.com/product/98631_400w.jpg'),
  ('Pokébox V for Vic i Tin Nobles Victoires', 'Coffret', 'Nobles Victoires', 'https://tcgplayer-cdn.tcgplayer.com/product/98632_400w.jpg'),
  ('Kit du Dresseur NB', 'Scellé', 'Kit du Dresseur NB (Excadrill)', 'https://tcgplayer-cdn.tcgplayer.com/product/98640_400w.jpg'),
  ('Display Pouvoirs Émergents', 'Display', 'Pouvoirs Émergents', 'https://tcgplayer-cdn.tcgplayer.com/product/98548_400w.jpg'),
  ('Booster Pouvoirs Émergents', 'Booster', 'Pouvoirs Émergents', 'https://tcgplayer-cdn.tcgplayer.com/product/98549_400w.jpg'),
  ('Deck à thème Pouvoirs Émergents « Toxic Tricks » (Brutapode)', 'Scellé', 'Pouvoirs Émergents', 'https://tcgplayer-cdn.tcgplayer.com/product/98617_400w.jpg'),
  ('Deck à thème Pouvoirs Émergents « Power Play » (Crocorible)', 'Scellé', 'Pouvoirs Émergents', 'https://tcgplayer-cdn.tcgplayer.com/product/98618_400w.jpg'),
  ('Coffret album Pouvoirs Émergents', 'Coffret', 'Pouvoirs Émergents', 'https://tcgplayer-cdn.tcgplayer.com/product/98619_400w.jpg'),
  ('Coffret Zoroark-Illusions Pouvoirs Émergents', 'Coffret', 'Pouvoirs Émergents', 'https://tcgplayer-cdn.tcgplayer.com/product/98620_400w.jpg'),
  ('Coffret Reshiram Pouvoirs Émergents', 'Coffret', 'Pouvoirs Émergents', 'https://tcgplayer-cdn.tcgplayer.com/product/98621_400w.jpg'),
  ('Coffret Zekrom Pouvoirs Émergents', 'Coffret', 'Pouvoirs Émergents', 'https://tcgplayer-cdn.tcgplayer.com/product/98622_400w.jpg'),
  ('Pokébox Evolved Battle Action Pouvoirs Émergents (Majaspic)', 'Coffret', 'Pouvoirs Émergents', 'https://tcgplayer-cdn.tcgplayer.com/product/98623_400w.jpg'),
  ('Pokébox Evolved Battle Action Pouvoirs Émergents (Roitiflam)', 'Coffret', 'Pouvoirs Émergents', 'https://tcgplayer-cdn.tcgplayer.com/product/98624_400w.jpg'),
  ('Pokébox Evolved Battle Action Pouvoirs Émergents (Clamiral)', 'Coffret', 'Pouvoirs Émergents', 'https://tcgplayer-cdn.tcgplayer.com/product/98625_400w.jpg'),
  ('Coffret figurine Starter es: Super Vipélierre Box Pouvoirs Émergents', 'Coffret', 'Pouvoirs Émergents', 'https://tcgplayer-cdn.tcgplayer.com/product/177530_400w.jpg'),
  ('Coffret figurine Starter es: Terrific Gruikui Box Pouvoirs Émergents', 'Coffret', 'Pouvoirs Émergents', 'https://tcgplayer-cdn.tcgplayer.com/product/177531_400w.jpg'),
  ('Coffret figurine Starter es: Outstanding Moustillon Box Pouvoirs Émergents', 'Coffret', 'Pouvoirs Émergents', 'https://tcgplayer-cdn.tcgplayer.com/product/177532_400w.jpg'),
  ('Display Noir & Blanc', 'Display', 'Noir & Blanc', 'https://tcgplayer-cdn.tcgplayer.com/product/98552_400w.jpg'),
  ('Booster Noir & Blanc', 'Booster', 'Noir & Blanc', 'https://tcgplayer-cdn.tcgplayer.com/product/98553_400w.jpg'),
  ('Deck à thème Noir & Blanc « Green Tornado » (Majaspic)', 'Scellé', 'Noir & Blanc', 'https://tcgplayer-cdn.tcgplayer.com/product/98610_400w.jpg'),
  ('Deck à thème Noir & Blanc « Red Frenzy » (Roitiflam)', 'Scellé', 'Noir & Blanc', 'https://tcgplayer-cdn.tcgplayer.com/product/98611_400w.jpg'),
  ('Deck à thème Noir & Blanc « Blue Assault » (Clamiral)', 'Scellé', 'Noir & Blanc', 'https://tcgplayer-cdn.tcgplayer.com/product/98612_400w.jpg'),
  ('Pokébox Vic i Box Noir & Blanc', 'Coffret', 'Noir & Blanc', 'https://tcgplayer-cdn.tcgplayer.com/product/98613_400w.jpg'),
  ('Coffret album Noir & Blanc', 'Coffret', 'Noir & Blanc', 'https://tcgplayer-cdn.tcgplayer.com/product/98614_400w.jpg'),
  ('Pokébox New Legends Noir & Blanc (Reshiram)', 'Coffret', 'Noir & Blanc', 'https://tcgplayer-cdn.tcgplayer.com/product/98615_400w.jpg'),
  ('Pokébox New Legends Noir & Blanc (Zekrom)', 'Coffret', 'Noir & Blanc', 'https://tcgplayer-cdn.tcgplayer.com/product/98616_400w.jpg'),
  ('Tripack Noir & Blanc (Grodoudou)', 'Scellé', 'Noir & Blanc', 'https://tcgplayer-cdn.tcgplayer.com/product/454432_400w.jpg'),
  ('Mini booster Noir & Blanc', 'Booster', 'Noir & Blanc', 'https://tcgplayer-cdn.tcgplayer.com/product/647775_400w.jpg'),
  ('Display L''Appel des Légendes', 'Display', 'L''Appel des Légendes', 'https://tcgplayer-cdn.tcgplayer.com/product/98514_400w.jpg'),
  ('Booster L''Appel des Légendes', 'Booster', 'L''Appel des Légendes', 'https://tcgplayer-cdn.tcgplayer.com/product/98515_400w.jpg'),
  ('Deck à thème L''Appel des Légendes « Retort » (Lucario)', 'Scellé', 'L''Appel des Légendes', 'https://tcgplayer-cdn.tcgplayer.com/product/644851_400w.jpg'),
  ('Booster Triomphe', 'Booster', 'Triomphe', 'https://tcgplayer-cdn.tcgplayer.com/product/98534_400w.jpg'),
  ('Display Triomphe', 'Display', 'Triomphe', 'https://tcgplayer-cdn.tcgplayer.com/product/98535_400w.jpg'),
  ('Booster Indomptable', 'Booster', 'Indomptable', 'https://tcgplayer-cdn.tcgplayer.com/product/98586_400w.jpg'),
  ('Display Indomptable', 'Display', 'Indomptable', 'https://tcgplayer-cdn.tcgplayer.com/product/98587_400w.jpg'),
  ('Booster Déchaînement', 'Booster', 'Déchaînement', 'https://tcgplayer-cdn.tcgplayer.com/product/98582_400w.jpg'),
  ('Display Déchaînement', 'Display', 'Déchaînement', 'https://tcgplayer-cdn.tcgplayer.com/product/98583_400w.jpg'),
  ('Kit du Dresseur HS (Léviator & Raichu)', 'Scellé', 'Kit du Dresseur HS (Léviator)', 'https://tcgplayer-cdn.tcgplayer.com/product/98731_400w.jpg'),
  ('Booster HeartGold SoulSilver', 'Booster', 'HeartGold SoulSilver', 'https://tcgplayer-cdn.tcgplayer.com/product/98530_400w.jpg'),
  ('Display HeartGold SoulSilver', 'Display', 'HeartGold SoulSilver', 'https://tcgplayer-cdn.tcgplayer.com/product/98531_400w.jpg'),
  ('Display Arceus', 'Display', 'Arceus', 'https://tcgplayer-cdn.tcgplayer.com/product/98593_400w.jpg'),
  ('Booster Arceus', 'Booster', 'Arceus', 'https://tcgplayer-cdn.tcgplayer.com/product/98594_400w.jpg'),
  ('Pokébox Arceus (Green)', 'Coffret', 'Arceus', 'https://tcgplayer-cdn.tcgplayer.com/product/485829_400w.jpg'),
  ('Pokébox Arceus (Blue)', 'Coffret', 'Arceus', 'https://tcgplayer-cdn.tcgplayer.com/product/485830_400w.jpg'),
  ('Blister Arceus', 'Scellé', 'Arceus', 'https://tcgplayer-cdn.tcgplayer.com/product/617025_400w.jpg'),
  ('Tripack Arceus (Darkrai)', 'Scellé', 'Arceus', 'https://tcgplayer-cdn.tcgplayer.com/product/659591_400w.jpg'),
  ('Deck à thème Arceus « Stormshaper »', 'Scellé', 'Arceus', 'https://tcgplayer-cdn.tcgplayer.com/product/678178_400w.jpg'),
  ('Deck à thème Arceus « Flamemaster »', 'Scellé', 'Arceus', 'https://tcgplayer-cdn.tcgplayer.com/product/678179_400w.jpg'),
  ('Lot Arceus', 'Scellé', 'Arceus', 'https://tcgplayer-cdn.tcgplayer.com/product/714415_400w.jpg'),
  ('Coffret poster Arceus', 'Coffret', 'Arceus', 'https://tcgplayer-cdn.tcgplayer.com/product/714416_400w.jpg'),
  ('Booster Rivaux Émergeants', 'Booster', 'Rivaux Émergeants', 'https://tcgplayer-cdn.tcgplayer.com/product/98542_400w.jpg'),
  ('Display Rivaux Émergeants', 'Display', 'Rivaux Émergeants', 'https://tcgplayer-cdn.tcgplayer.com/product/98543_400w.jpg'),
  ('Booster Vainqueurs Suprêmes', 'Booster', 'Vainqueurs Suprêmes', 'https://tcgplayer-cdn.tcgplayer.com/product/98574_400w.jpg'),
  ('Display Vainqueurs Suprêmes', 'Display', 'Vainqueurs Suprêmes', 'https://tcgplayer-cdn.tcgplayer.com/product/98575_400w.jpg'),
  ('Deck à thème Vainqueurs Suprêmes « Overflow »', 'Scellé', 'Vainqueurs Suprêmes', 'https://tcgplayer-cdn.tcgplayer.com/product/645310_400w.jpg'),
  ('Booster Platine', 'Booster', 'Platine', 'https://tcgplayer-cdn.tcgplayer.com/product/98591_400w.jpg'),
  ('Display Platine', 'Display', 'Platine', 'https://tcgplayer-cdn.tcgplayer.com/product/98592_400w.jpg'),
  ('Deck à thème Platine « Flourish »', 'Scellé', 'Platine', 'https://tcgplayer-cdn.tcgplayer.com/product/229173_400w.jpg'),
  ('Deck à thème Platine « Rebellion »', 'Scellé', 'Platine', 'https://tcgplayer-cdn.tcgplayer.com/product/229175_400w.jpg'),
  ('Pokébox Spring 2009 Platine (Shaymin LV.X)', 'Coffret', 'Platine', 'https://tcgplayer-cdn.tcgplayer.com/product/485824_400w.jpg'),
  ('Pokébox Spring 2009 Platine (Dialga LV.X)', 'Coffret', 'Platine', 'https://tcgplayer-cdn.tcgplayer.com/product/485825_400w.jpg'),
  ('Pokébox Fall 2009 Platine (Carchacrok LV.X)', 'Coffret', 'Platine', 'https://tcgplayer-cdn.tcgplayer.com/product/485826_400w.jpg'),
  ('Pokébox Fall 2009 Platine (Rayquaza LV.X)', 'Coffret', 'Platine', 'https://tcgplayer-cdn.tcgplayer.com/product/485827_400w.jpg'),
  ('Display Tempête', 'Display', 'Tempête', 'https://tcgplayer-cdn.tcgplayer.com/product/98588_400w.jpg'),
  ('Booster Tempête', 'Booster', 'Tempête', 'https://tcgplayer-cdn.tcgplayer.com/product/98589_400w.jpg'),
  ('Display Éveil des Légendes', 'Display', 'Éveil des Légendes', 'https://tcgplayer-cdn.tcgplayer.com/product/98536_400w.jpg'),
  ('Booster Éveil des Légendes', 'Booster', 'Éveil des Légendes', 'https://tcgplayer-cdn.tcgplayer.com/product/98537_400w.jpg'),
  ('Deck à thème Metal Surge Éveil des Légendes', 'Scellé', 'Éveil des Légendes', 'https://tcgplayer-cdn.tcgplayer.com/product/693133_400w.jpg'),
  ('Display Aube Majestueuse', 'Display', 'Aube Majestueuse', 'https://tcgplayer-cdn.tcgplayer.com/product/98584_400w.jpg'),
  ('Booster Aube Majestueuse', 'Booster', 'Aube Majestueuse', 'https://tcgplayer-cdn.tcgplayer.com/product/98585_400w.jpg'),
  ('Deck à thème Aube Majestueuse « Polar Frost »', 'Scellé', 'Aube Majestueuse', 'https://tcgplayer-cdn.tcgplayer.com/product/229132_400w.jpg'),
  ('Deck à thème Aube Majestueuse « Forest Force »', 'Scellé', 'Aube Majestueuse', 'https://tcgplayer-cdn.tcgplayer.com/product/229134_400w.jpg'),
  ('Display Duels au Sommet', 'Display', 'Duels au Sommet', 'https://tcgplayer-cdn.tcgplayer.com/product/98544_400w.jpg'),
  ('Booster Duels au Sommet', 'Booster', 'Duels au Sommet', 'https://tcgplayer-cdn.tcgplayer.com/product/98545_400w.jpg'),
  ('Deck à thème Eternal Time Duels au Sommet', 'Scellé', 'Duels au Sommet', 'https://tcgplayer-cdn.tcgplayer.com/product/735463_400w.jpg'),
  ('Deck à thème Infinite Space Duels au Sommet', 'Scellé', 'Duels au Sommet', 'https://tcgplayer-cdn.tcgplayer.com/product/735464_400w.jpg'),
  ('Deck à thème Endless Nuit Duels au Sommet', 'Scellé', 'Duels au Sommet', 'https://tcgplayer-cdn.tcgplayer.com/product/735467_400w.jpg'),
  ('Display Merveilles Secrètes', 'Display', 'Merveilles Secrètes', 'https://tcgplayer-cdn.tcgplayer.com/product/98568_400w.jpg'),
  ('Booster Merveilles Secrètes', 'Booster', 'Merveilles Secrètes', 'https://tcgplayer-cdn.tcgplayer.com/product/98569_400w.jpg'),
  ('Deck à thème Powerhouse Merveilles Secrètes', 'Scellé', 'Merveilles Secrètes', 'https://tcgplayer-cdn.tcgplayer.com/product/735465_400w.jpg'),
  ('Deck à thème Lavaflow Merveilles Secrètes', 'Scellé', 'Merveilles Secrètes', 'https://tcgplayer-cdn.tcgplayer.com/product/735466_400w.jpg'),
  ('Kit du Dresseur DP (Manaphy & Lucario)', 'Scellé', 'Kit du Dresseur DP (Manaphy)', 'https://tcgplayer-cdn.tcgplayer.com/product/98949_400w.jpg'),
  ('Display Trésors Mystérieux', 'Display', 'Trésors Mystérieux', 'https://tcgplayer-cdn.tcgplayer.com/product/98560_400w.jpg'),
  ('Booster Trésors Mystérieux', 'Booster', 'Trésors Mystérieux', 'https://tcgplayer-cdn.tcgplayer.com/product/98561_400w.jpg'),
  ('Deck à thème Trésors Mystérieux « Skull Charge »', 'Scellé', 'Trésors Mystérieux', 'https://tcgplayer-cdn.tcgplayer.com/product/229176_400w.jpg'),
  ('Deck à thème Trésors Mystérieux « Armor Fortress »', 'Scellé', 'Trésors Mystérieux', 'https://tcgplayer-cdn.tcgplayer.com/product/229177_400w.jpg'),
  ('Display Diamant & Perle', 'Display', 'Diamant & Perle', 'https://tcgplayer-cdn.tcgplayer.com/product/98524_400w.jpg'),
  ('Booster Diamant & Perle', 'Booster', 'Diamant & Perle', 'https://tcgplayer-cdn.tcgplayer.com/product/98525_400w.jpg'),
  ('Deck à thème Diamant & Perle « Terra Firma »', 'Scellé', 'Diamant & Perle', 'https://tcgplayer-cdn.tcgplayer.com/product/228804_400w.jpg'),
  ('Deck à thème Diamant & Perle « Inferno Zone »', 'Scellé', 'Diamant & Perle', 'https://tcgplayer-cdn.tcgplayer.com/product/228805_400w.jpg'),
  ('Deck à thème Diamant & Perle « Royal Frost »', 'Scellé', 'Diamant & Perle', 'https://tcgplayer-cdn.tcgplayer.com/product/228806_400w.jpg'),
  ('Display Gardiens du Pouvoir', 'Display', 'Gardiens du Pouvoir', 'https://tcgplayer-cdn.tcgplayer.com/product/98528_400w.jpg'),
  ('Booster Gardiens du Pouvoir', 'Booster', 'Gardiens du Pouvoir', 'https://tcgplayer-cdn.tcgplayer.com/product/98529_400w.jpg'),
  ('Blister Gardiens du Pouvoir', 'Scellé', 'Gardiens du Pouvoir', 'https://tcgplayer-cdn.tcgplayer.com/product/616213_400w.jpg'),
  ('Display Île des Dragons', 'Display', 'Île des Dragons', 'https://tcgplayer-cdn.tcgplayer.com/product/98532_400w.jpg'),
  ('Booster Île des Dragons', 'Booster', 'Île des Dragons', 'https://tcgplayer-cdn.tcgplayer.com/product/98533_400w.jpg'),
  ('Blister Île des Dragons', 'Scellé', 'Île des Dragons', 'https://tcgplayer-cdn.tcgplayer.com/product/616216_400w.jpg'),
  ('Display Créateurs de Légendes', 'Display', 'Créateurs de Légendes', 'https://tcgplayer-cdn.tcgplayer.com/product/98556_400w.jpg'),
  ('Booster Créateurs de Légendes', 'Booster', 'Créateurs de Légendes', 'https://tcgplayer-cdn.tcgplayer.com/product/98557_400w.jpg'),
  ('Booster Fantômes Holon', 'Booster', 'Fantômes Holon', 'https://tcgplayer-cdn.tcgplayer.com/product/98522_400w.jpg'),
  ('Display Fantômes Holon', 'Display', 'Fantômes Holon', 'https://tcgplayer-cdn.tcgplayer.com/product/98523_400w.jpg'),
  ('Deck à thème Fantômes Holon « FireMist »', 'Scellé', 'Fantômes Holon', 'https://tcgplayer-cdn.tcgplayer.com/product/232850_400w.jpg'),
  ('Deck à thème Fantômes Holon « FloodRush »', 'Scellé', 'Fantômes Holon', 'https://tcgplayer-cdn.tcgplayer.com/product/232851_400w.jpg'),
  ('Kit du Dresseur EX 2 (Posipi & Négapi)', 'Scellé', 'Kit du Dresseur EX 2 (Posipi)', 'https://tcgplayer-cdn.tcgplayer.com/product/98951_400w.jpg'),
  ('Display Espèces Delta', 'Display', 'Espèces Delta', 'https://tcgplayer-cdn.tcgplayer.com/product/98943_400w.jpg'),
  ('Booster Espèces Delta', 'Booster', 'Espèces Delta', 'https://tcgplayer-cdn.tcgplayer.com/product/98944_400w.jpg'),
  ('Deck à thème Espèces Delta « Breakthrough »', 'Scellé', 'Espèces Delta', 'https://tcgplayer-cdn.tcgplayer.com/product/232863_400w.jpg'),
  ('Deck à thème Espèces Delta « Steeplechase »', 'Scellé', 'Espèces Delta', 'https://tcgplayer-cdn.tcgplayer.com/product/232864_400w.jpg'),
  ('Display Forces Cachées', 'Display', 'Forces Cachées', 'https://tcgplayer-cdn.tcgplayer.com/product/98576_400w.jpg'),
  ('Booster Forces Cachées', 'Booster', 'Forces Cachées', 'https://tcgplayer-cdn.tcgplayer.com/product/98577_400w.jpg'),
  ('Deck à thème Forces Cachées « Golden Sky » (Ho-Oh)', 'Scellé', 'Forces Cachées', 'https://tcgplayer-cdn.tcgplayer.com/product/232865_400w.jpg'),
  ('Deck à thème Forces Cachées « Silvery Ocean » (Lugia)', 'Scellé', 'Forces Cachées', 'https://tcgplayer-cdn.tcgplayer.com/product/232866_400w.jpg'),
  ('Booster Gardiens de Cristal', 'Booster', 'Gardiens de Cristal', 'https://tcgplayer-cdn.tcgplayer.com/product/98566_400w.jpg'),
  ('Display Gardiens de Cristal', 'Display', 'Gardiens de Cristal', 'https://tcgplayer-cdn.tcgplayer.com/product/98567_400w.jpg'),
  ('Display Tempête de Sable', 'Display', 'Tempête de Sable', 'https://tcgplayer-cdn.tcgplayer.com/product/98564_400w.jpg'),
  ('Booster Tempête de Sable', 'Booster', 'Tempête de Sable', 'https://tcgplayer-cdn.tcgplayer.com/product/98565_400w.jpg'),
  ('Deck à thème Tempête de Sable « Caravan »', 'Scellé', 'Tempête de Sable', 'https://tcgplayer-cdn.tcgplayer.com/product/234511_400w.jpg'),
  ('Booster Émeraude', 'Booster', 'Émeraude', 'https://tcgplayer-cdn.tcgplayer.com/product/98546_400w.jpg'),
  ('Display Émeraude', 'Display', 'Émeraude', 'https://tcgplayer-cdn.tcgplayer.com/product/98547_400w.jpg'),
  ('Deck à thème Émeraude « Hydrobloom » (Milobellus)', 'Scellé', 'Émeraude', 'https://tcgplayer-cdn.tcgplayer.com/product/232874_400w.jpg'),
  ('Deck à thème Émeraude « Wildfire » (Élecsprint)', 'Scellé', 'Émeraude', 'https://tcgplayer-cdn.tcgplayer.com/product/232875_400w.jpg'),
  ('Booster Deoxys', 'Booster', 'Deoxys', 'https://tcgplayer-cdn.tcgplayer.com/product/98562_400w.jpg'),
  ('Display Deoxys', 'Display', 'Deoxys', 'https://tcgplayer-cdn.tcgplayer.com/product/98563_400w.jpg'),
  ('Deck à thème Deoxys « Starcharge »', 'Scellé', 'Deoxys', 'https://tcgplayer-cdn.tcgplayer.com/product/232861_400w.jpg'),
  ('Deck à thème Deoxys « Jetstream »', 'Scellé', 'Deoxys', 'https://tcgplayer-cdn.tcgplayer.com/product/232862_400w.jpg'),
  ('Display Rouge Feu & Vert Feuille', 'Display', 'Rouge Feu & Vert Feuille', 'https://tcgplayer-cdn.tcgplayer.com/product/98945_400w.jpg'),
  ('Booster Rouge Feu & Vert Feuille', 'Booster', 'Rouge Feu & Vert Feuille', 'https://tcgplayer-cdn.tcgplayer.com/product/98946_400w.jpg'),
  ('Deck à thème Rouge Feu & Vert Feuille « LeafGreen » (Herbizarre)', 'Scellé', 'Rouge Feu & Vert Feuille', 'https://tcgplayer-cdn.tcgplayer.com/product/488299_400w.jpg'),
  ('Blister Rouge Feu & Vert Feuille', 'Scellé', 'Rouge Feu & Vert Feuille', 'https://tcgplayer-cdn.tcgplayer.com/product/488312_400w.jpg'),
  ('Booster Légendes Oubliées', 'Booster', 'Légendes Oubliées', 'https://tcgplayer-cdn.tcgplayer.com/product/98595_400w.jpg'),
  ('Display Légendes Oubliées', 'Display', 'Légendes Oubliées', 'https://tcgplayer-cdn.tcgplayer.com/product/98596_400w.jpg'),
  ('Deck à thème Légendes Oubliées « Forest Guardian » (Dark Celebi)', 'Scellé', 'Légendes Oubliées', 'https://tcgplayer-cdn.tcgplayer.com/product/215765_400w.jpg'),
  ('Deck à thème Légendes Oubliées « Wish Maker » (Jirachi)', 'Scellé', 'Légendes Oubliées', 'https://tcgplayer-cdn.tcgplayer.com/product/215766_400w.jpg'),
  ('Display de decks à thème Légendes Oubliées', 'Display', 'Légendes Oubliées', 'https://tcgplayer-cdn.tcgplayer.com/product/530143_400w.jpg'),
  ('Kit du Dresseur EX (Latias & Latios)', 'Scellé', 'Kit du Dresseur EX (Latias)', 'https://tcgplayer-cdn.tcgplayer.com/product/98950_400w.jpg'),
  ('Display Dragon', 'Display', 'Dragon', 'https://tcgplayer-cdn.tcgplayer.com/product/98518_400w.jpg'),
  ('Booster Dragon', 'Booster', 'Dragon', 'https://tcgplayer-cdn.tcgplayer.com/product/98519_400w.jpg'),
  ('Deck à thème Dragon « FireFang » (Drattak)', 'Scellé', 'Dragon', 'https://tcgplayer-cdn.tcgplayer.com/product/488300_400w.jpg'),
  ('Booster Team Magma vs Team Aqua', 'Booster', 'Team Magma vs Team Aqua', 'https://tcgplayer-cdn.tcgplayer.com/product/98550_400w.jpg'),
  ('Display Team Magma vs Team Aqua', 'Display', 'Team Magma vs Team Aqua', 'https://tcgplayer-cdn.tcgplayer.com/product/98551_400w.jpg'),
  ('Deck à thème Team Magma Team Magma vs Team Aqua « EX Team Magma » (Groudon)', 'Scellé', 'Team Magma vs Team Aqua', 'https://tcgplayer-cdn.tcgplayer.com/product/488301_400w.jpg'),
  ('Deck à thème EX Ruby & Sapphire Team Magma vs Team Aqua « Ruby » (Braségali)', 'Scellé', 'Team Magma vs Team Aqua', 'https://tcgplayer-cdn.tcgplayer.com/product/488309_400w.jpg'),
  ('Deck à thème EX Ruby & Sapphire Team Magma vs Team Aqua « Sapphire » (Laggron)', 'Scellé', 'Team Magma vs Team Aqua', 'https://tcgplayer-cdn.tcgplayer.com/product/488310_400w.jpg'),
  ('Booster Ruby and Sapphire Rubis & Saphir', 'Booster', 'Rubis & Saphir', 'https://tcgplayer-cdn.tcgplayer.com/product/98558_400w.jpg'),
  ('Display Ruby and Sapphire Rubis & Saphir', 'Display', 'Rubis & Saphir', 'https://tcgplayer-cdn.tcgplayer.com/product/98559_400w.jpg'),
  ('Blister Rubis & Saphir', 'Scellé', 'Rubis & Saphir', 'https://tcgplayer-cdn.tcgplayer.com/product/488315_400w.jpg'),
  ('Booster Aquapolis', 'Booster', 'Aquapolis', 'https://tcgplayer-cdn.tcgplayer.com/product/138152_400w.jpg'),
  ('Booster Expédition', 'Booster', 'Expédition', 'https://tcgplayer-cdn.tcgplayer.com/product/138151_400w.jpg'),
  ('Deck à thème Expédition « Electric Garden »', 'Scellé', 'Expédition', 'https://tcgplayer-cdn.tcgplayer.com/product/234504_400w.jpg'),
  ('Deck à thème Expédition « Echo »', 'Scellé', 'Expédition', 'https://tcgplayer-cdn.tcgplayer.com/product/451096_400w.jpg'),
  ('Booster Neo Destiny (Unlimited Edition)', 'Booster', 'Neo Destiny', 'https://tcgplayer-cdn.tcgplayer.com/product/138147_400w.jpg'),
  ('Booster Neo Destiny (1st Edition)', 'Booster', 'Neo Destiny', 'https://tcgplayer-cdn.tcgplayer.com/product/138148_400w.jpg'),
  ('Deck à thème Neo Destiny « Light »', 'Scellé', 'Neo Destiny', 'https://tcgplayer-cdn.tcgplayer.com/product/232869_400w.jpg'),
  ('Deck à thème Neo Destiny « Dark »', 'Scellé', 'Neo Destiny', 'https://tcgplayer-cdn.tcgplayer.com/product/232872_400w.jpg'),
  ('Display Neo Destiny (1st Edition)', 'Display', 'Neo Destiny', 'https://tcgplayer-cdn.tcgplayer.com/product/563754_400w.jpg'),
  ('Display Neo Destiny (Unlimited Edition)', 'Display', 'Neo Destiny', 'https://tcgplayer-cdn.tcgplayer.com/product/563755_400w.jpg'),
  ('Booster Neo Revelation (1st Edition)', 'Booster', 'Neo Revelation', 'https://tcgplayer-cdn.tcgplayer.com/product/138145_400w.jpg'),
  ('Booster Neo Revelation (Unlimited Edition)', 'Booster', 'Neo Revelation', 'https://tcgplayer-cdn.tcgplayer.com/product/138146_400w.jpg'),
  ('Display Neo Revelation (1st Edition)', 'Display', 'Neo Revelation', 'https://tcgplayer-cdn.tcgplayer.com/product/634445_400w.jpg'),
  ('Booster Neo Discovery (Unlimited Edition)', 'Booster', 'Neo Discovery', 'https://tcgplayer-cdn.tcgplayer.com/product/138143_400w.jpg'),
  ('Booster Neo Discovery (1st Edition)', 'Booster', 'Neo Discovery', 'https://tcgplayer-cdn.tcgplayer.com/product/138144_400w.jpg'),
  ('Deck à thème Neo Discovery « Brain Wave »', 'Scellé', 'Neo Discovery', 'https://tcgplayer-cdn.tcgplayer.com/product/234510_400w.jpg'),
  ('Duopack Neo Discovery (Unlimited Edition)', 'Scellé', 'Neo Discovery', 'https://tcgplayer-cdn.tcgplayer.com/product/282509_400w.jpg'),
  ('Deck à thème Neo Discovery « Wallop »', 'Scellé', 'Neo Discovery', 'https://tcgplayer-cdn.tcgplayer.com/product/451097_400w.jpg'),
  ('Booster Neo Genesis (1st Edition)', 'Booster', 'Neo Genesis', 'https://tcgplayer-cdn.tcgplayer.com/product/138141_400w.jpg'),
  ('Booster Neo Genesis (Unlimited Edition)', 'Booster', 'Neo Genesis', 'https://tcgplayer-cdn.tcgplayer.com/product/138142_400w.jpg'),
  ('Display Neo Genesis (1st Edition)', 'Display', 'Neo Genesis', 'https://tcgplayer-cdn.tcgplayer.com/product/193334_400w.jpg'),
  ('Display Neo Genesis (Unlimited Edition)', 'Display', 'Neo Genesis', 'https://tcgplayer-cdn.tcgplayer.com/product/193335_400w.jpg'),
  ('Deck à thème Neo Genesis « Cold Fusion »', 'Scellé', 'Neo Genesis', 'https://tcgplayer-cdn.tcgplayer.com/product/234505_400w.jpg'),
  ('Deck à thème Neo Genesis « Hotfoot »', 'Scellé', 'Neo Genesis', 'https://tcgplayer-cdn.tcgplayer.com/product/451098_400w.jpg'),
  ('Lot Pikachu World Collection Pikachu World Collection', 'Scellé', 'Pikachu World Collection', 'https://tcgplayer-cdn.tcgplayer.com/product/161757_400w.jpg'),
  ('Booster Team Rocket (Unlimited Edition)', 'Booster', 'Team Rocket', 'https://tcgplayer-cdn.tcgplayer.com/product/138135_400w.jpg'),
  ('Booster Team Rocket (1st Edition)', 'Booster', 'Team Rocket', 'https://tcgplayer-cdn.tcgplayer.com/product/138136_400w.jpg'),
  ('Deck à thème Team Rocket « Devastation »', 'Scellé', 'Team Rocket', 'https://tcgplayer-cdn.tcgplayer.com/product/176942_400w.jpg'),
  ('Deck à thème Team Rocket « Trouble »', 'Scellé', 'Team Rocket', 'https://tcgplayer-cdn.tcgplayer.com/product/176943_400w.jpg'),
  ('Display Team Rocket (1st Edition)', 'Display', 'Team Rocket', 'https://tcgplayer-cdn.tcgplayer.com/product/209436_400w.jpg'),
  ('Display Team Rocket (Unlimited Edition)', 'Display', 'Team Rocket', 'https://tcgplayer-cdn.tcgplayer.com/product/209437_400w.jpg'),
  ('Display Fossile (Unlimited Edition)', 'Display', 'Fossile', 'https://tcgplayer-cdn.tcgplayer.com/product/107600_400w.jpg'),
  ('Display Fossile (1st Edition)', 'Display', 'Fossile', 'https://tcgplayer-cdn.tcgplayer.com/product/107601_400w.jpg'),
  ('Deck à thème Fossile « BodyGuard »', 'Scellé', 'Fossile', 'https://tcgplayer-cdn.tcgplayer.com/product/107607_400w.jpg'),
  ('Deck à thème Fossile « LockDown »', 'Scellé', 'Fossile', 'https://tcgplayer-cdn.tcgplayer.com/product/107608_400w.jpg'),
  ('Booster Fossile (1st Edition)', 'Booster', 'Fossile', 'https://tcgplayer-cdn.tcgplayer.com/product/138133_400w.jpg'),
  ('Booster Fossile (Unlimited Edition)', 'Booster', 'Fossile', 'https://tcgplayer-cdn.tcgplayer.com/product/138134_400w.jpg'),
  ('Blister Fossile', 'Scellé', 'Fossile', 'https://tcgplayer-cdn.tcgplayer.com/product/692399_400w.jpg'),
  ('Display Jungle (1st Edition)', 'Display', 'Jungle', 'https://tcgplayer-cdn.tcgplayer.com/product/107598_400w.jpg'),
  ('Display Jungle (Unlimited Edition)', 'Display', 'Jungle', 'https://tcgplayer-cdn.tcgplayer.com/product/107599_400w.jpg'),
  ('Booster Jungle (1st Edition)', 'Booster', 'Jungle', 'https://tcgplayer-cdn.tcgplayer.com/product/138128_400w.jpg'),
  ('Booster Jungle (Unlimited Edition)', 'Booster', 'Jungle', 'https://tcgplayer-cdn.tcgplayer.com/product/138129_400w.jpg'),
  ('Deck à thème Jungle « Power Reserve »', 'Scellé', 'Jungle', 'https://tcgplayer-cdn.tcgplayer.com/product/234498_400w.jpg'),
  ('Deck à thème Jungle « Water Blast »', 'Scellé', 'Jungle', 'https://tcgplayer-cdn.tcgplayer.com/product/234499_400w.jpg'),
  ('Deck de démarrage 2-Player Set de base', 'Scellé', 'Set de base', 'https://tcgplayer-cdn.tcgplayer.com/product/136400_400w.jpg'),
  ('Deck à thème Set de base « Blackout »', 'Scellé', 'Set de base', 'https://tcgplayer-cdn.tcgplayer.com/product/136401_400w.jpg'),
  ('Deck à thème Set de base « Zap! »', 'Scellé', 'Set de base', 'https://tcgplayer-cdn.tcgplayer.com/product/136402_400w.jpg'),
  ('Deck à thème Set de base « Brushfire »', 'Scellé', 'Set de base', 'https://tcgplayer-cdn.tcgplayer.com/product/136403_400w.jpg'),
  ('Deck à thème Set de base « Overgrowth »', 'Scellé', 'Set de base', 'https://tcgplayer-cdn.tcgplayer.com/product/136404_400w.jpg'),
  ('Booster Set de base (Revised Unlimited Edition)', 'Booster', 'Set de base', 'https://tcgplayer-cdn.tcgplayer.com/product/138130_400w.jpg'),
  ('Display Set de base (Revised Unlimited Edition)', 'Display', 'Set de base', 'https://tcgplayer-cdn.tcgplayer.com/product/185731_400w.jpg'),
  ('Scan-Tastic Spectacular Promo Pack Promos Wizards (Ho-oh & Galopa)', 'Scellé', 'Promos Wizards', 'https://tcgplayer-cdn.tcgplayer.com/product/477048_400w.jpg'),
  ('McDonald''s 2024 Match & Battle Pack 2024 Promo McDonald''s', 'Scellé', '2024 Promo McDonald''s', 'https://tcgplayer-cdn.tcgplayer.com/product/615609_400w.jpg'),
  ('McDonald''s 2023 Match & Battle Pack 2023 Promo McDonald''s', 'Scellé', '2023 Promo McDonald''s', 'https://tcgplayer-cdn.tcgplayer.com/product/516527_400w.jpg'),
  ('McDonald''s 2022 Match & Battle Pack 2022 Promo McDonald''s', 'Scellé', '2022 Promo McDonald''s', 'https://tcgplayer-cdn.tcgplayer.com/product/282530_400w.jpg'),
  ('Booster McDonald''s 25th Anniversary 2021 Promo McDonald''s', 'Booster', '2021 Promo McDonald''s', 'https://tcgplayer-cdn.tcgplayer.com/product/232748_400w.jpg')
) as v(nom, type_item, serie, image_url)
join public.type_item t on t.libelle = v.type_item
join public.serie s on s.nom = v.serie
where not exists (
  select 1 from public.produit p
  where lower(p.nom) = lower(v.nom) and p.id_type_item = t.id_type_item and p.id_serie = s.id_serie and p.statut = 'approved'
);

-- Extensions japonaises (catalogue « Pokémon Japan » de TCGplayer), dans les mêmes blocs que les autres.
insert into public.serie (nom, code, id_bloc, date_sortie, nb_cartes, tcgplayer_group_id, japonaise)
select v.nom, v.code, b.id_bloc, v.date_sortie::date, v.nb_cartes, v.groupe, true
from (values
  ('Aura Seeker', 'M7', 'Méga-Évolution', '2026-11-27', 114, 24956),
  ('Mega Feraligatr ex, Mega Dragonite ex, and Mega Gengar ex Special Deck Set', 'mG', 'Méga-Évolution', '2026-11-13', 38, 24945),
  ('MEGA Expansion 30th Celebration', 'M6a', 'Méga-Évolution', '2026-09-16', 176, 24721),
  ('30th CELEBRATION Premium Deck Set Espeon & Umbreon', 'MF', 'Méga-Évolution', '2026-09-16', 49, 24856),
  ('Storm Emeralda', 'M6', 'Méga-Évolution', '2026-07-31', 116, 24791),
  ('Starter Set ex Eevee ex', 'MEE', 'Méga-Évolution', '2026-07-31', 20, 24793),
  ('Starter Set ex Meowscarada ex', 'MEM', 'Méga-Évolution', '2026-07-31', 18, 24794),
  ('Starter Set ex Zoroark ex', 'MEZ', 'Méga-Évolution', '2026-07-31', 20, 24792),
  ('Abyss Eye', 'M5', 'Méga-Évolution', '2026-05-22', 118, 24711),
  ('Ninja Spinner', 'M4', 'Méga-Évolution', '2026-03-13', 120, 24653),
  ('Nihil Zero', 'M3', 'Méga-Évolution', '2026-01-23', 117, 24600),
  ('Start Deck 100 Battle Collection', 'MC', 'Méga-Évolution', '2025-12-19', 791, 24567),
  ('Start Deck 100 Battle Collection CoroCiao Version', 'MP1', 'Méga-Évolution', '2025-12-19', 23, 24607),
  ('Japanese CD Promo', null, 'Méga-Évolution', '2025-12-01', 4, 24568),
  ('MEGA Dream ex', 'M2a', 'Méga-Évolution', '2025-11-28', 250, 24499),
  ('Inferno X', 'M2', 'Méga-Évolution', '2025-09-26', 116, 24459),
  ('MEGA Starter Set Mega Gengar ex', 'MBG', 'Méga-Évolution', '2025-09-12', 22, 24444),
  ('MEGA Starter Set Mega Diancie ex', 'MBD', 'Méga-Évolution', '2025-09-05', 22, 24445),
  ('Mega Evolution Era Unnumbered Energies', null, 'Méga-Évolution', '2025-09-05', 4, 24781),
  ('M-P Promotional Cards', 'M-P', 'Méga-Évolution', '2025-08-08', 165, 24423),
  ('Mega Brave', 'm1L', 'Méga-Évolution', '2025-08-01', 93, 24399),
  ('Mega Symphonia', 'm1S', 'Méga-Évolution', '2025-08-01', 92, 24400),
  ('Premium Trainer Box MEGA', 'MA', 'Méga-Évolution', '2025-08-01', 43, 24972),
  ('Scarlet & Violet Era Unnumbered Energies', null, 'Écarlate & Violet', '2025-08-01', 5, 24420),
  ('Black Bolt', 'SV11B', 'Écarlate & Violet', '2025-06-06', 174, 24349),
  ('White Flare', 'SV11W', 'Écarlate & Violet', '2025-06-06', 174, 24350),
  ('The Glory of Team Rocket', 'SV10', 'Écarlate & Violet', '2025-04-18', 132, 24310),
  ('Heat Wave Arena', 'SV9a', 'Écarlate & Violet', '2025-03-14', 92, 24260),
  ('ex Starter Set Marnie''s Morpeko & Grimmsnarl ex', 'SVOM', 'Écarlate & Violet', '2025-02-21', 20, 24231),
  ('ex Starter Set Steven''s Beldum & Metagross ex', 'SVOD', 'Écarlate & Violet', '2025-02-21', 19, 24230),
  ('Battle Partners', 'SV9', 'Écarlate & Violet', '2025-01-24', 132, 24173),
  ('Battle Partners Deck Build Box', 'SVN', 'Écarlate & Violet', '2025-01-24', 45, 24174),
  ('Terastal Fest ex', 'SV8a', 'Écarlate & Violet', '2024-12-06', 237, 23909),
  ('Generations Start Decks', 'SVM', 'Écarlate & Violet', '2024-11-22', 175, 24324),
  ('Super Electric Breaker', 'SV8', 'Écarlate & Violet', '2024-10-18', 138, 23777),
  ('SV-P Promotional Cards', 'SV-P', 'Écarlate & Violet', '2024-10-18', 231, 23779),
  ('Paradise Dragona', 'SV7a', 'Écarlate & Violet', '2024-09-13', 94, 23604),
  ('Ceruledge ex Stellar Tera Type Starter Set', 'svL', 'Écarlate & Violet', '2024-08-30', 21, 23793),
  ('Sylveon ex Stellar Tera Type Starter Set', 'svLN', 'Écarlate & Violet', '2024-08-30', 22, 23798),
  ('Special Box Collections', 'SBC', 'Écarlate & Violet', '2024-08-01', null, 24425),
  ('Stellar Miracle Deck Build Box', 'svK', 'Écarlate & Violet', '2024-07-19', 45, 23794),
  ('Stellar Miracle', 'SV7', 'Écarlate & Violet', '2024-07-19', 135, 23615),
  ('Night Wanderer', 'SV6a', 'Écarlate & Violet', '2024-06-07', 94, 23603),
  ('Chien-Pao ex Battle Master Deck', 'svJP', 'Écarlate & Violet', '2024-05-17', 19, 23795),
  ('Terastal Charizard ex Battle Master Deck', 'svJL', 'Écarlate & Violet', '2024-05-17', 21, 23796),
  ('Transformation Mask', 'SV6', 'Écarlate & Violet', '2024-04-26', 133, 23614),
  ('Crimson Haze', 'SV5a', 'Écarlate & Violet', '2024-03-22', 96, 23602),
  ('Battle Academy', 'svI', 'Écarlate & Violet', '2024-03-08', 74, 23822),
  ('Ancient Koraidon ex Starter Deck & Build Set', 'svHK', 'Écarlate & Violet', '2024-01-26', 53, 23810),
  ('Future Miraidon ex Starter Deck & Build Set', 'svHM', 'Écarlate & Violet', '2024-01-26', 51, 23811),
  ('Wild Force', 'SV5K', 'Écarlate & Violet', '2024-01-26', 100, 23612),
  ('Cyber Judge', 'SV5M', 'Écarlate & Violet', '2024-01-26', 100, 23613),
  ('Shiny Treasure ex', 'SV4a', 'Écarlate & Violet', '2023-12-01', 360, 23601),
  ('Venusaur, Charizard & Blastoise Special Deck Set', 'svG', 'Écarlate & Violet', '2023-11-10', 51, 23812),
  ('Ancient Roar', 'SV4K', 'Écarlate & Violet', '2023-10-27', 95, 23610),
  ('Future Flash', 'SV4M', 'Écarlate & Violet', '2023-10-27', 95, 23611),
  ('Mewtwo ex Terastal Starter Set', 'svEM', 'Écarlate & Violet', '2023-09-22', 20, 23799),
  ('Skeledirge ex Terastal Starter Set', 'svEL', 'Écarlate & Violet', '2023-09-22', 20, 23800),
  ('Raging Surf', 'SV3a', 'Écarlate & Violet', '2023-09-22', 92, 23600),
  ('Ruler of the Black Flame Deck Build Box', 'svF', 'Écarlate & Violet', '2023-07-28', 38, 23801),
  ('Ruler of the Black Flame', 'SV3', 'Écarlate & Violet', '2023-07-28', 141, 23609),
  ('2023 World Championships Yokohama Deck: Pikachu', 'WCS23', 'Écarlate & Violet', '2023-07-28', 30, 23802),
  ('ex Start Decks', 'svD', 'Écarlate & Violet', '2023-07-07', 139, 23803),
  ('Pokémon Card 151', 'SV2a', 'Écarlate & Violet', '2023-06-16', 210, 23599),
  ('ex Special Set', 'svP1', 'Écarlate & Violet', '2023-05-19', 7, 23804),
  ('Clay Burst', 'SV2D', 'Écarlate & Violet', '2023-04-14', 99, 23608),
  ('Snow Hazard', 'SV2P', 'Écarlate & Violet', '2023-04-14', 99, 23607),
  ('ex Starter Set Pikachu ex & Pawmot', 'svC', 'Écarlate & Violet', '2023-03-24', 16, 23805),
  ('Triplet Beat', 'SV1a', 'Écarlate & Violet', '2023-03-10', 103, 23598),
  ('Triple Starter Deck Set VMAX', null, 'Écarlate & Violet', '2023-03-01', null, 24468),
  ('Pokémon TCG Classic: Blastoise', 'CLV', 'Écarlate & Violet', '2023-02-27', 34, 23817),
  ('Pokémon TCG Classic: Charizard', 'CLL', 'Écarlate & Violet', '2023-02-27', 34, 23818),
  ('Pokémon TCG Classic: Venusaur', 'CLF', 'Écarlate & Violet', '2023-02-27', 32, 23819),
  ('ex Starter Set Fuecoco & Ampharos ex', 'svAW', 'Écarlate & Violet', '2023-01-20', 21, 23809),
  ('ex Starter Set Quaxly & Mimikyu ex', 'svAM', 'Écarlate & Violet', '2023-01-20', 23, 23808),
  ('ex Starter Set Sprigatito & Lucario ex', 'svAM', 'Écarlate & Violet', '2023-01-20', 23, 23807),
  ('Premium Trainer Box ex', 'svB', 'Écarlate & Violet', '2023-01-20', 28, 23806),
  ('Scarlet ex', 'SV1S', 'Écarlate & Violet', '2023-01-20', 108, 23605),
  ('Violet ex', 'SV1V', 'Écarlate & Violet', '2023-01-20', 108, 23606),
  ('VSTAR Universe', 'S12a', 'Épée & Bouclier', '2022-12-02', 262, 23645),
  ('Charizard VSTAR vs Rayquaza VMAX Special Deck Set', 's0', 'Épée & Bouclier', '2022-11-04', 30, 23830),
  ('Paradigm Trigger', 'S12', 'Épée & Bouclier', '2022-10-21', 125, 23632),
  ('Incandescent Arcana', 'S11a', 'Épée & Bouclier', '2022-09-02', 94, 23642),
  ('VSTAR Special Set', 'sp6', 'Épée & Bouclier', '2022-08-05', 6, 23831),
  ('Lost Abyss', 'S11', 'Épée & Bouclier', '2022-07-15', 127, 23631),
  ('Deoxys VSTAR & VMAX High-Class Deck', 'sPD', 'Épée & Bouclier', '2022-07-15', 20, 23832),
  ('Zeraora VSTAR & VMAX High-Class Deck', 'sPZ', 'Épée & Bouclier', '2022-07-15', 20, 23833),
  ('Pokémon GO', 'S10b', 'Épée & Bouclier', '2022-06-17', 93, 23641),
  ('Dark Phantasma', 'S10a', 'Épée & Bouclier', '2022-05-13', 99, 23640),
  ('Time Gazer', 'S10D', 'Épée & Bouclier', '2022-04-08', 88, 23629),
  ('Space Juggler', 'S10P', 'Épée & Bouclier', '2022-04-08', 88, 23630),
  ('Start Deck 100 CoroCoro Comic Version', 'sN', 'Épée & Bouclier', '2022-03-01', 24, 23835),
  ('Battle Region', 'S9a', 'Épée & Bouclier', '2022-02-25', 93, 23639),
  ('Darkrai Starter Set VSTAR', 'sLD', 'Épée & Bouclier', '2022-02-25', 20, 23866),
  ('Lucario Starter Set VSTAR', 'sLL', 'Épée & Bouclier', '2022-02-25', 21, 23836),
  ('Star Birth', 'S9', 'Épée & Bouclier', '2022-01-14', 127, 23628),
  ('VSTAR Premium Trainer Box', 'sK', 'Épée & Bouclier', '2022-01-14', 30, 23837),
  ('Start Deck 100', 'SI', 'Épée & Bouclier', '2021-12-17', 422, 23859),
  ('VMAX Climax', 'S8b', 'Épée & Bouclier', '2021-12-03', 285, 23644),
  ('25th Anniversary Golden Box', 's8a-G', 'Épée & Bouclier', '2021-12-01', 15, 23838),
  ('Zacian & Zamazenta vs Eternatus Special Deck Set', 'sJ', 'Épée & Bouclier', '2021-11-05', 30, 23839),
  ('25th Anniversary Collection', 'S8a', 'Épée & Bouclier', '2021-10-22', 30, 23638),
  ('Promo Card Pack 25th Anniversary Edition', 's8a-P', 'Épée & Bouclier', '2021-10-22', 25, 23847),
  ('Fusion Arts', 'S8', 'Épée & Bouclier', '2021-09-24', 129, 23627),
  ('V-UNION Special Card Sets', 'sp5', 'Épée & Bouclier', '2021-08-20', 13, 23840),
  ('Skyscraping Perfection', 'S7D', 'Épée & Bouclier', '2021-07-09', 90, 23625),
  ('Blue Sky Stream', 'S7R', 'Épée & Bouclier', '2021-07-09', 90, 23626),
  ('Sword & Shield Family Pokémon Card Game', 'sH', 'Épée & Bouclier', '2021-07-09', 59, 23865),
  ('Gengar VMAX High-Class Deck', 'sGG', 'Épée & Bouclier', '2021-07-07', 21, 23826),
  ('Inteleon VMAX High-Class Deck', 'sGI', 'Épée & Bouclier', '2021-07-07', 23, 23827),
  ('Eevee Heroes', 'S6a', 'Épée & Bouclier', '2021-05-28', 101, 23637),
  ('Eevee Heroes VMAX Special Set', 'sp4', 'Épée & Bouclier', '2021-05-28', 4, 23841),
  ('Silver Lance', 'S6H', 'Épée & Bouclier', '2021-04-23', 95, 23623),
  ('Jet-Black Spirit', 'S6K', 'Épée & Bouclier', '2021-04-23', 95, 23624),
  ('Silver Lance & Jet-Black Spirit Jumbo Pack Set', 'sp3', 'Épée & Bouclier', '2021-04-23', 6, 23829),
  ('Peerless Fighters', 'S5a', 'Épée & Bouclier', '2021-03-19', 96, 23636),
  ('Single Strike Master', 'S5I', 'Épée & Bouclier', '2021-01-22', 91, 23621),
  ('Rapid Strike Master', 'S5R', 'Épée & Bouclier', '2021-01-22', 91, 23622),
  ('Single Strike & Rapid Strike Premium Trainer Boxes', 'sF', 'Épée & Bouclier', '2021-01-22', 33, 23864),
  ('Charizard Starter Set VMAX 2', 'sC2', 'Épée & Bouclier', '2020-12-04', 21, 23843),
  ('Venusaur Starter Set VMAX', 'sEF', 'Épée & Bouclier', '2020-12-04', 21, 23844),
  ('Blastoise Starter Set VMAX', 'sEK', 'Épée & Bouclier', '2020-12-04', 20, 23842),
  ('Shiny Star V', 'S4a', 'Épée & Bouclier', '2020-11-20', 330, 23643),
  ('VMAX Special Set', 'sp2', 'Épée & Bouclier', '2020-10-23', 8, 23852),
  ('Amazing Volt Tackle', 'S4', 'Épée & Bouclier', '2020-09-18', 121, 23620),
  ('Legendary Heartbeat', 'S3a', 'Épée & Bouclier', '2020-07-10', 94, 23635),
  ('V Starter Decks', 'sD', 'Épée & Bouclier', '2020-07-10', 127, 23853),
  ('Infinity Zone', 'S3', 'Épée & Bouclier', '2020-06-05', 119, 23619),
  ('Explosive Walker', 'S2a', 'Épée & Bouclier', '2020-04-24', 86, 23634),
  ('Charizard Starter Set VMAX', 'sC', 'Épée & Bouclier', '2020-03-27', 21, 23854),
  ('Grimmsnarl Starter Set VMAX', 'sC', 'Épée & Bouclier', '2020-03-27', 20, 23855),
  ('Rebellion Crash', 'S2', 'Épée & Bouclier', '2020-03-06', 115, 23618),
  ('VMAX Rising', 'S1a', 'Épée & Bouclier', '2020-02-07', 86, 23633),
  ('Zacian + Zamazenta Box', 'sp1', 'Épée & Bouclier', '2019-12-27', 7, 23856),
  ('Shield', 'S1H', 'Épée & Bouclier', '2019-12-06', 75, 23617),
  ('Sword', 'S1W', 'Épée & Bouclier', '2019-12-06', 75, 23616),
  ('Sword & Shield Premium Trainer Box', 'sB', 'Épée & Bouclier', '2019-12-06', 24, 23863),
  ('Sword & Shield Era Unnumbered Energies', null, 'Épée & Bouclier', '2019-12-06', 9, 24817),
  ('Fighting Starter Set V', 'sA', 'Épée & Bouclier', '2019-11-29', 24, 23857),
  ('Fire Starter Set V', 'sA', 'Épée & Bouclier', '2019-11-29', 23, 23858),
  ('Grass Starter Set V', 'sA', 'Épée & Bouclier', '2019-11-29', 23, 23860),
  ('Lightning Starter Set V', 'sA', 'Épée & Bouclier', '2019-11-29', 24, 23861),
  ('Water Starter Set V', 'sA', 'Épée & Bouclier', '2019-11-29', 23, 23862),
  ('Sword & Shield Promos', 'S-P', 'Épée & Bouclier', '2019-11-01', 334, 23876),
  ('Extra Regulation Box', 'BW', 'Soleil & Lune', '2019-10-04', 48, 24514),
  ('TAG TEAM GX: Tag All Stars', 'SM12a', 'Soleil & Lune', '2019-10-04', 235, 23709),
  ('Alter Genesis', 'SM12', 'Soleil & Lune', '2019-09-06', 117, 23691),
  ('Dream League', 'SM11b', 'Soleil & Lune', '2019-08-02', 75, 23706),
  ('Remix Bout', 'SM11a', 'Soleil & Lune', '2019-07-05', 80, 23705),
  ('Miracle Twin', 'SM11', 'Soleil & Lune', '2019-05-31', 115, 23690),
  ('Tag Team GX Starter Sets', 'smM', 'Soleil & Lune', '2019-05-31', 31, 23868),
  ('Sky Legend', 'SM10b', 'Soleil & Lune', '2019-04-26', 69, 23704),
  ('Great Detective Pikachu', 'smP2', 'Soleil & Lune', '2019-04-26', 25, 23869),
  ('GG End', 'SM10a', 'Soleil & Lune', '2019-04-05', 69, 23703),
  ('Sun & Moon Family Pokémon Card Game', 'smL', 'Soleil & Lune', '2019-03-15', 57, 23870),
  ('Double Blaze', 'SM10', 'Soleil & Lune', '2019-03-01', 115, 23689),
  ('Tag Team GX Deck Build Box', 'smN', 'Soleil & Lune', '2019-03-01', 29, 23871),
  ('Full Metal Wall', 'SM9b', 'Soleil & Lune', '2019-02-01', 69, 23702),
  ('Trainer Battle Decks', 'smK', 'Soleil & Lune', '2019-01-25', 31, 23872),
  ('Night Unison', 'SM9a', 'Soleil & Lune', '2019-01-11', 70, 23701),
  ('Tag Bolt', 'SM9', 'Soleil & Lune', '2018-12-07', 118, 23688),
  ('Tag Team GX Premium Trainer Box', 'smJ', 'Soleil & Lune', '2018-12-07', 35, 23873),
  ('Flareon-GX, Vaporeon-GX & Jolteon-GX Starter Sets', 'smI', 'Soleil & Lune', '2018-11-23', 38, 23875),
  ('GX Ultra Shiny', 'SM8b', 'Soleil & Lune', '2018-11-02', 250, 23708),
  ('Dark Order', 'SM8a', 'Soleil & Lune', '2018-10-05', 65, 23700),
  ('Super-Burst Impact', 'SM8', 'Soleil & Lune', '2018-09-07', 111, 23687),
  ('Fairy Rise', 'SM7b', 'Soleil & Lune', '2018-08-03', 63, 23699),
  ('GX Starter Decks', 'smH', 'Soleil & Lune', '2018-07-13', 131, 23888),
  ('Thunderclap Spark', 'SM7a', 'Soleil & Lune', '2018-07-06', 73, 23698),
  ('Sky-Splitting Charisma', 'SM7', 'Soleil & Lune', '2018-06-01', 112, 23686),
  ('Champion Road', 'SM6b', 'Soleil & Lune', '2018-05-30', 86, 23697),
  ('Dragon Storm', 'SM6a', 'Soleil & Lune', '2018-04-06', 66, 23696),
  ('Forbidden Light', 'SM6', 'Soleil & Lune', '2018-03-02', 110, 23685),
  ('Ultra Sun & Ultra Moon Deck Build Boxes', 'smG', 'Soleil & Lune', '2018-02-16', 41, 23886),
  ('Ultra Force', 'SM5+', 'Soleil & Lune', '2018-01-19', 68, 23695),
  ('Ultra Moon', 'SM5M', 'Soleil & Lune', '2017-12-08', 78, 23684),
  ('Ultra Sun', 'SM5S', 'Soleil & Lune', '2017-12-08', 78, 23683),
  ('Ultra Sun & Ultra Moon Premium Trainer Box', 'smF', 'Soleil & Lune', '2017-12-08', 20, 23885),
  ('Solgaleo-GX & Lunala-GX Legendary Starter Set', 'smE', 'Soleil & Lune', '2017-11-10', 21, 23884),
  ('GX Battle Boost', 'SM4+', 'Soleil & Lune', '2017-10-20', 125, 23707),
  ('Ultradimensional Beasts', 'SM4A', 'Soleil & Lune', '2017-09-15', 62, 23682),
  ('Awakened Heroes', 'SM4S', 'Soleil & Lune', '2017-09-15', 62, 23681),
  ('Shining Legends', 'SM3+', 'Soleil & Lune', '2017-07-15', 82, 23694),
  ('To Have Seen the Battle Rainbow', 'SM3H', 'Soleil & Lune', '2017-06-16', 64, 23679),
  ('Darkness that Consumes Light', 'SM3N', 'Soleil & Lune', '2017-06-16', 64, 23680),
  ('The Best of XY', 'XY', 'Soleil & Lune', '2017-04-21', 187, 23887),
  ('Facing a New Trial', 'SM2+', 'Soleil & Lune', '2017-04-21', 66, 23693),
  ('Ash vs Team Rocket Deck Kit', 'smD', 'Soleil & Lune', '2017-04-21', 26, 23883),
  ('Islands Await You', 'SM2K', 'Soleil & Lune', '2017-03-17', 62, 23677),
  ('Alolan Moonlight', 'SM2L', 'Soleil & Lune', '2017-03-17', 62, 23678),
  ('Tapu Bulu-GX Enhanced Starter Set', 'smC', 'Soleil & Lune', '2017-03-17', 21, 23882),
  ('Enhanced Expansion Pack Sun & Moon', 'sm1+', 'Soleil & Lune', '2017-01-27', 68, 23880),
  ('Rockruff Full Power Deck', 'smP1', 'Soleil & Lune', '2016-12-15', 13, 23877),
  ('Collection Moon', 'SM1M', 'Soleil & Lune', '2016-12-09', 73, 23676),
  ('Collection Sun', 'SM1S', 'Soleil & Lune', '2016-12-09', 73, 23675),
  ('Sun & Moon Starter Set', 'smA', 'Soleil & Lune', '2016-12-09', 59, 23879),
  ('Premium Trainer Box', 'smB', 'Soleil & Lune', '2016-12-09', 18, 23878),
  ('Sun & Moon Era Unnumbered Energies', null, 'Soleil & Lune', '2016-12-09', 9, 24785),
  ('Pikachu''s New Friends', 'SM0', 'Soleil & Lune', '2016-11-18', 4, 23674),
  ('Sun & Moon Promos', 'SM-P', 'Soleil & Lune', '2016-11-01', 409, 23881),
  ('Expansion Pack 20th Anniversary', 'CP6', 'XY', '2016-09-16', 103, 23982),
  ('Mythical & Legendary Dream Shine Collection', 'CP5', 'XY', '2016-07-16', 38, 23981),
  ('Fever-Burst Fighter', 'XY11-Bb', 'XY', '2016-06-17', 59, 23916),
  ('Cruel Traitor', 'XY11-Br', 'XY', '2016-06-17', 59, 23917),
  ('Premium Champion Pack', 'CP4', 'XY', '2016-04-16', 131, 23972),
  ('Awakening Psychic King', 'XY10', 'XY', '2016-03-18', 88, 23913),
  ('Zygarde-EX Perfect Battle Deck', 'XYG', 'XY', '2016-03-18', 19, 23968),
  ('M Audino-EX Mega Battle Deck', 'XYH', 'XY', '2016-03-18', 26, 23969),
  ('BREAK Starter Pack', '20th', 'XY', '2016-02-27', 77, 23963),
  ('PokeKyun Collection', 'CP3', 'XY', '2016-01-29', 32, 23970),
  ('Rage of the Broken Heavens', 'XY9', 'XY', '2015-12-11', 89, 23927),
  ('Golduck BREAK + Palkia-EX Combo Deck', 'XYF', 'XY', '2015-10-09', 16, 23965),
  ('Noivern BREAK Evolution Pack', 'SNP', 'XY', '2015-09-26', 10, 23987),
  ('Raichu BREAK Evolution Pack', 'SNP', 'XY', '2015-09-26', 10, 23988),
  ('Blue Shock', 'XY8-Bb', 'XY', '2015-09-26', 65, 23925),
  ('Red Flash', 'XY8-Br', 'XY', '2015-09-26', 65, 23926),
  ('M Master Deck Build Box Power Style', 'MMB', 'XY', '2015-08-07', 51, 23985),
  ('M Master Deck Build Box Speed Style', 'MMB', 'XY', '2015-08-07', 49, 23986),
  ('Legendary Shine Collection', 'CP2', 'XY', '2015-07-18', 27, 23966),
  ('Emboar-EX vs Togekiss-EX Deck Kit', 'XYE', 'XY', '2015-07-18', 22, 23962),
  ('Bandit Ring', 'XY7', 'XY', '2015-06-20', 97, 23924),
  ('Emerald Break', 'XY6', 'XY', '2015-03-14', 91, 23923),
  ('M Rayquaza-EX Mega Battle Deck', 'XYD', 'XY', '2015-03-14', 18, 23961),
  ('Magma Gang vs Aqua Gang: Double Crisis', 'CP1', 'XY', '2015-01-30', 34, 23964),
  ('Gaia Volcano', 'XY5-Bg', 'XY', '2014-12-13', 80, 23921),
  ('Tidal Storm', 'XY5-Bt', 'XY', '2014-12-13', 80, 23922),
  ('Super Legend Set: Xerneas-EX & Yveltal-EX', 'XYC', 'XY', '2014-11-14', 23, 23960),
  ('Phantom Gate', 'XY4', 'XY', '2014-09-13', 97, 23920),
  ('Dialga-EX + Aegislash-EX Hyper Metal Chain Deck', 'XYB', 'XY', '2014-09-13', 19, 23959),
  ('Rising Fist', 'XY3', 'XY', '2014-06-14', 105, 23919),
  ('Wild Blaze', 'XY2', 'XY', '2014-03-15', 90, 23918),
  ('M Charizard-EX Mega Battle Deck', 'XYA', 'XY', '2014-03-15', 21, 23958),
  ('Xerneas Half Deck', 'X30', 'XY', '2014-01-31', 14, 23980),
  ('Yveltal Half Deck', 'Y30', 'XY', '2014-01-31', 14, 23971),
  ('Collection X', 'XY-Bx', 'XY', '2013-12-13', 63, 23914),
  ('Collection Y', 'XY-By', 'XY', '2013-12-13', 63, 23915),
  ('XY Beginning Set', 'HXY', 'XY', '2013-11-08', 39, 23983),
  ('XY Era Unnumbered Energies', null, 'XY', '2013-11-08', 9, 24153),
  ('XY Promos', 'XY-P', 'XY', '2013-08-01', 299, 23908),
  ('EX Battle Boost', 'EBB', 'Noir & Blanc', '2013-07-13', 99, 23912),
  ('Mewtwo vs Genesect Deck Kit (Genesect)', 'MG', 'Noir & Blanc', '2013-07-13', 16, 23955),
  ('Mewtwo vs Genesect Deck Kit (Mewtwo)', 'MG', 'Noir & Blanc', '2013-07-13', 16, 23937),
  ('Blastoise + Kyurem-EX Combo Deck', 'K+K', 'Noir & Blanc', '2013-03-15', 18, 23938),
  ('Megalo Cannon', 'BW9', 'Noir & Blanc', '2013-03-15', 86, 23906),
  ('Shiny Collection', 'SC', 'Noir & Blanc', '2013-02-01', 25, 23911),
  ('Spiral Force', 'BW8', 'Noir & Blanc', '2012-12-14', 58, 23904),
  ('Thunder Knuckle', 'BW8', 'Noir & Blanc', '2012-12-14', 58, 23905),
  ('Everyone''s Exciting Battle', 'WAK', 'Noir & Blanc', '2012-11-16', 47, 23939),
  ('Team Plasma Battle Gift Set', 'PBG', 'Noir & Blanc', '2012-11-16', 16, 23949),
  ('Black Kyurem-EX Battle Strength Deck', 'BKB', 'Noir & Blanc', '2012-10-19', 18, 23946),
  ('White Kyurem-EX Battle Strength Deck', 'BKW', 'Noir & Blanc', '2012-10-19', 18, 23947),
  ('Plasma Gale', 'BW7', 'Noir & Blanc', '2012-09-14', 79, 23903),
  ('Master Deck Build Box EX', 'MDB', 'Noir & Blanc', '2012-09-14', 46, 23940),
  ('Team Plasma''s Powered Half Deck', 'PPD', 'Noir & Blanc', '2012-09-14', 17, 23945),
  ('Cold Flare', 'BW6', 'Noir & Blanc', '2012-07-13', 65, 23902),
  ('Freeze Bolt', 'BW6', 'Noir & Blanc', '2012-07-13', 65, 23901),
  ('National Beginning Set', 'HSZ', 'Noir & Blanc', '2012-04-20', 34, 24863),
  ('Keldeo Battle Strength Deck', 'KLD', 'Noir & Blanc', '2012-04-20', 15, 23941),
  ('Dragon Blade', 'BW5', 'Noir & Blanc', '2012-03-16', 55, 23900),
  ('Dragon Blast', 'BW5', 'Noir & Blanc', '2012-03-16', 55, 23899),
  ('Garchomp Half Deck', 'GBR', 'Noir & Blanc', '2012-03-16', 15, 23942),
  ('Hydreigon Half Deck', 'SZD', 'Noir & Blanc', '2012-03-16', 15, 23943),
  ('Dragon Selection', 'DS', 'Noir & Blanc', '2012-01-27', 20, 23910),
  ('Dark Rush', 'BW4', 'Noir & Blanc', '2011-12-16', 76, 23898),
  ('Battle Gift Set: Thundurus vs Tornadus', 'BGS', 'Noir & Blanc', '2011-11-18', 20, 23944),
  ('Beginning Set Pikachu Version', 'HSP', 'Noir & Blanc', '2011-11-18', 1, 24900),
  ('Reshiram-EX Battle Strength Deck', 'BKR', 'Noir & Blanc', '2011-10-21', 18, 23935),
  ('Zekrom-EX Battle Strength Deck', 'BKZ', 'Noir & Blanc', '2011-10-21', 18, 23936),
  ('Hail Blizzard', 'BW3', 'Noir & Blanc', '2011-09-16', 57, 23897),
  ('Psycho Drive', 'BW3', 'Noir & Blanc', '2011-09-16', 57, 23896),
  ('Red Collection', 'BW2', 'Noir & Blanc', '2011-07-15', 72, 23895),
  ('Battle Theme Deck: Victini', 'BTV', 'Noir & Blanc', '2011-06-17', 21, 23934),
  ('Cobalion Battle Strength Deck', 'BK', 'Noir & Blanc', '2011-03-18', 14, 23952),
  ('Terrakion Battle Strength Deck', 'BK', 'Noir & Blanc', '2011-03-18', 14, 23951),
  ('Virizion Battle Strength Deck', 'BK', 'Noir & Blanc', '2011-03-18', 14, 23950),
  ('Black Collection', 'BW1', 'Noir & Blanc', '2010-12-17', 56, 23893),
  ('White Collection', 'BW1', 'Noir & Blanc', '2010-12-17', 55, 23894),
  ('BW-P Promotional cards', 'BW-P', 'Noir & Blanc', '2010-12-01', 236, 24342),
  ('Beginning Set', 'HS', 'HeartGold SoulSilver', '2010-10-29', 2, 24903),
  ('Journey Partners Collection Sheet', 'CS1', 'HeartGold SoulSilver', '2010-09-18', 9, 23933),
  ('Clash at the Summit', 'L3', 'HeartGold SoulSilver', '2010-07-08', 81, 24024),
  ('Lost Link', 'LL', 'HeartGold SoulSilver', '2010-04-16', 40, 24022),
  ('Revival Legends', 'L2', 'HeartGold SoulSilver', '2010-02-11', 81, 24021),
  ('Steelix Constructed Standard Deck', 'L2', 'HeartGold SoulSilver', '2010-02-11', 19, 24080),
  ('Tyranitar Constructed Standard Deck', 'L2', 'HeartGold SoulSilver', '2010-02-11', 19, 24081),
  ('Battle Starter Deck (Blastoise)', 'B', 'HeartGold SoulSilver', '2009-11-20', 10, 24056),
  ('Battle Starter Deck (Magmortar)', 'B', 'HeartGold SoulSilver', '2009-11-20', 9, 24057),
  ('Battle Starter Deck (Raichu)', 'B', 'HeartGold SoulSilver', '2009-11-20', 11, 24058),
  ('Battle Starter Deck (Torterra)', 'B', 'HeartGold SoulSilver', '2009-11-20', 10, 24059),
  ('Leafeon vs Metagross Expert Deck (Leafeon)', 'E', 'HeartGold SoulSilver', '2009-11-20', 15, 24028),
  ('Leafeon vs Metagross Expert Deck (Metagross)', 'E', 'HeartGold SoulSilver', '2009-11-20', 14, 24029),
  ('HeartGold Collection', 'L1', 'HeartGold SoulSilver', '2009-10-09', 70, 24025),
  ('SoulSilver Collection', 'L1', 'HeartGold SoulSilver', '2009-10-09', 71, 24026),
  ('Legends Promos', 'L-P', 'HeartGold SoulSilver', '2009-09-01', 79, 24023),
  ('Movie Commemoration Random Pack', null, 'Platine', '2009-07-18', 22, 24144),
  ('Melee! Pokémon Scramble', null, 'Platine', '2009-07-10', 19, 24151),
  ('Arceus LV.X Deck: Grass & Fire', 'Pt', 'Platine', '2009-07-08', 17, 24054),
  ('Arceus LV.X Deck: Lightning & Psychic', 'Pt', 'Platine', '2009-07-08', 17, 24055),
  ('Advent of Arceus', 'Pt4', 'Platine', '2009-07-08', 90, 24001),
  ('Mewtwo LV.X Collection Pack', 'PtM', 'Platine', '2009-04-18', 12, 24004),
  ('Regigigas LV.X Collection Pack', 'PtR', 'Platine', '2009-04-18', 12, 24005),
  ('Shaymin LV.X Collection Pack', 'PtS', 'Platine', '2009-04-18', 12, 24006),
  ('Beat of the Frontier', 'Pt3', 'Platine', '2009-03-06', 100, 24000),
  ('LEGEND Era Unnumbered Energies', null, 'HeartGold SoulSilver', '2009-02-10', 8, 24862),
  ('Garchomp vs Charizard SP Deck Kit (Charizard)', 'Pt', 'Platine', '2008-12-26', 16, 24033),
  ('Garchomp vs Charizard SP Deck Kit (Garchomp)', 'Pt', 'Platine', '2008-12-26', 13, 24032),
  ('Infernape vs Gallade SP Deck Kit (Gallade)', 'Pt', 'Platine', '2008-12-26', 12, 24031),
  ('Infernape vs Gallade SP Deck Kit (Infernape)', 'Pt', 'Platine', '2008-12-26', 18, 24030),
  ('Bonds to the End of Time', 'Pt2', 'Platine', '2008-12-26', 90, 23999),
  ('DPt Gift Box (Chimchar)', 'DPt', 'Platine', '2008-11-20', 13, 24035),
  ('DPt Gift Box (Pikachu)', 'DPt', 'Platine', '2008-11-20', 10, 24036),
  ('DPt Gift Box (Piplup)', 'DPt', 'Platine', '2008-11-20', 12, 24037),
  ('DPt Gift Box (Turtwig)', 'DPt', 'Platine', '2008-11-20', 12, 24038),
  ('Entry Pack DPt (Dialga)', null, 'Platine', '2008-10-10', 13, 24042),
  ('Entry Pack DPt (Giratina)', null, 'Platine', '2008-10-10', 13, 24043),
  ('Entry Pack DPt (Palkia)', null, 'Platine', '2008-10-10', 13, 24044),
  ('Galactic''s Conquest', 'Pt1', 'Platine', '2008-10-10', 96, 23998),
  ('DPt-P Promotional cards', null, 'Platine', '2008-10-01', 51, 24136),
  ('11th Movie Commemoration Set', null, 'Diamant & Perle', '2008-08-01', 9, 24145),
  ('Giratina vs Dialga Deck Kit (Dialga)', null, 'Diamant & Perle', '2008-07-10', 14, 24045),
  ('Giratina vs Dialga Deck Kit (Giratina)', null, 'Diamant & Perle', '2008-07-10', 13, 24046),
  ('Intense Fight in the Destroyed Sky', null, 'Diamant & Perle', '2008-07-10', 92, 24027),
  ('Cry from the Mysterious', 'DP5', 'Diamant & Perle', '2008-03-14', 65, 23979),
  ('Temple of Anger', 'DP5', 'Diamant & Perle', '2008-03-14', 65, 23978),
  ('Heatran vs Regigigas Deck Kit', 'DP5', 'Diamant & Perle', '2008-03-14', 23, 24039),
  ('Entry Pack ''08', 'DP', 'Diamant & Perle', '2007-11-30', 42, 24041),
  ('Dawn Dash', 'DP4', 'Diamant & Perle', '2007-10-26', 65, 23976),
  ('Moonlit Pursuit', 'DP4', 'Diamant & Perle', '2007-10-26', 70, 23977),
  ('Magmortar vs Electivire Deck Kit', 'DP4', 'Diamant & Perle', '2007-10-26', 26, 24052),
  ('10th Movie Commemoration Set', null, 'Diamant & Perle', '2007-08-03', 11, 24146),
  ('Dialga LV.X Constructed Standard Deck', 'DP3', 'Diamant & Perle', '2007-07-05', 18, 24050),
  ('Shining Darkness', 'DP3', 'Diamant & Perle', '2007-07-05', 119, 23975),
  ('Palkia LV.X Constructed Standard Deck', 'DP3', 'Diamant & Perle', '2007-07-05', 19, 24051),
  ('World Champions Pack', null, 'Diamant & Perle', '2007-07-05', 108, 24053),
  ('PPP Promotional cards', null, 'Diamant & Perle', '2007-05-01', 7, 24152),
  ('Bastiodon the Defender Half Deck', 'DP2', 'Diamant & Perle', '2007-03-02', 14, 24047),
  ('Secret of the Lakes', 'DP2', 'Diamant & Perle', '2007-03-02', 123, 23974),
  ('Rampardos the Attacker Constructed Half Deck', 'DP2', 'Diamant & Perle', '2007-03-02', 15, 24048),
  ('DP-P Promotional cards', null, 'Diamant & Perle', '2006-12-01', 127, 24137),
  ('Space-Time Creation', 'DP1', 'Diamant & Perle', '2006-11-30', 121, 23973),
  ('Entry Pack', 'DP1', 'Diamant & Perle', '2006-10-27', 28, 24040),
  ('Movie Commemoration VS Pack: Sea''s Manaphy', null, 'EX', '2006-07-15', 19, 24147),
  ('Imprison! Gardevoir ex Constructed Standard Deck', null, 'EX', '2006-06-29', 24, 24091),
  ('Offense and Defense of the Furthest Ends', null, 'EX', '2006-06-29', 68, 24090),
  ('Shockwave! Tyranitar ex Constructed Standard Deck', null, 'EX', '2006-06-29', 24, 24092),
  ('Miracle Crystal', null, 'EX', '2006-03-10', 75, 24099),
  ('Earth''s Groudon ex Constructed Starter Deck', null, 'EX', '2006-03-03', 16, 24082),
  ('Ocean''s Kyogre ex Constructed Starter Deck', null, 'EX', '2006-03-03', 16, 24083),
  ('Holon Phantom', null, 'EX', '2006-01-27', 52, 24084),
  ('Trainer Prize Cards', null, 'EX', '2006-01-06', 11, 24521),
  ('Gift Box Mew - Lucario (Crawdaunt Quarter Deck)', null, 'EX', '2005-11-16', 15, 24095),
  ('Gift Box Mew - Lucario (Lucario Quarter Deck)', null, 'EX', '2005-11-16', 15, 24094),
  ('Gift Box Mew - Lucario (Mew Quarter Deck)', null, 'EX', '2005-11-16', 15, 24093),
  ('Gift Box Mew - Lucario (Mightyena Quarter Deck)', null, 'EX', '2005-11-16', 15, 24096),
  ('Gift Box Mew - Lucario (Pokémon Star)', null, 'EX', '2005-11-16', 2, 24098),
  ('Holon Research Tower', null, 'EX', '2005-10-28', 86, 24085),
  ('Holon Research Tower Fire Quarter Deck', null, 'EX', '2005-09-30', 15, 24086),
  ('Holon Research Tower Lightning Quarter Deck', null, 'EX', '2005-09-30', 14, 24087),
  ('Holon Research Tower Water Quarter Deck', null, 'EX', '2005-09-30', 15, 24088),
  ('Movie Commemoration VS Pack: Aura''s Lucario', null, 'EX', '2005-07-16', 20, 24148),
  ('Master Kit (Bulbasaur)', null, 'EX', '2005-07-15', 9, 24100),
  ('Master Kit (Side Deck)', null, 'EX', '2005-07-15', 10, 24159),
  ('Master Kit (Torchic)', null, 'EX', '2005-07-15', 11, 24158),
  ('Mirage Forest', null, 'EX', '2005-06-30', 86, 24101),
  ('Mirage''s Mew Constructed Starter Deck', null, 'EX', '2005-06-30', 16, 24102),
  ('Golden Sky, Silvery Ocean', null, 'EX', '2005-04-08', 106, 24103),
  ('PokePark Blue', null, 'EX', '2005-03-18', 9, 24835),
  ('PokePark Forest', null, 'EX', '2005-03-18', 9, 24154),
  ('Feraligatr Constructed Starter Deck', null, 'EX', '2005-03-05', 16, 24104),
  ('Meganium Constructed Starter Deck', null, 'EX', '2005-03-05', 16, 24105),
  ('Typhlosion Constructed Starter Deck', null, 'EX', '2005-03-05', 16, 24106),
  ('Fighting Quick Construction Pack', null, 'EX', '2005-01-16', 15, 24107),
  ('Fire Quick Construction Pack', null, 'EX', '2005-01-16', 15, 24108),
  ('Grass Quick Construction Pack', null, 'EX', '2005-01-16', 15, 24109),
  ('Lightning Quick Construction Pack', null, 'EX', '2005-01-16', 15, 24110),
  ('Psychic Quick Construction Pack', null, 'EX', '2005-01-16', 15, 24111),
  ('Water Quick Construction Pack', null, 'EX', '2005-01-16', 15, 24112),
  ('Black Deck Kit', null, 'EX', '2004-11-19', 20, 24134),
  ('Emerald Gift Box (Deoxys)', null, 'EX', '2004-11-19', 19, 24127),
  ('Emerald Gift Box (Rayquaza)', null, 'EX', '2004-11-19', 19, 24130),
  ('Rocket Gang Strikes Back', null, 'EX', '2004-11-19', 85, 24135),
  ('Silver Deck Kit', null, 'EX', '2004-10-15', 20, 24113),
  ('Movie Commemoration VS Pack: Sky-Splitting Deoxys', null, 'EX', '2004-07-17', 19, 24503),
  ('Clash of the Blue Sky', null, 'EX', '2004-07-01', 82, 24114),
  ('Deoxys Constructed Starter Deck', null, 'EX', '2004-07-01', 15, 24115),
  ('Rayquaza Constructed Starter Deck', null, 'EX', '2004-07-01', 15, 24116),
  ('Flight of Legends', null, 'EX', '2004-04-09', 82, 24117),
  ('Random Constructed Starter Decks (Venusaur/Charizard/Blastoise)', null, 'EX', '2004-03-19', 52, 24612),
  ('PCG-P Promotional cards', null, 'EX', '2004-02-01', 154, 24138),
  ('Metagross Constructed Starter Deck', null, 'EX', '2004-01-16', 19, 24118),
  ('Undone Seal', null, 'EX', '2004-01-16', 83, 24119),
  ('Gift Box (Latias)', null, 'EX', '2003-11-17', 18, 24120),
  ('Gift Box (Latios)', null, 'EX', '2003-11-17', 18, 24121),
  ('Aqua Deck Kit', null, 'EX', '2003-10-24', 33, 24122),
  ('Magma Deck Kit', null, 'EX', '2003-10-24', 33, 24123),
  ('Magma VS Aqua: Two Ambitions', null, 'EX', '2003-10-24', 80, 24124),
  ('Movie Commemoration VS Pack', null, 'EX', '2003-07-19', 19, 24149),
  ('Flygon Constructed Starter Deck', null, 'EX', '2003-06-25', 19, 24125),
  ('Rulers of the Heavens', null, 'EX', '2003-06-25', 54, 24128),
  ('Salamence Constructed Starter Deck', null, 'EX', '2003-06-25', 19, 24126),
  ('Miracle of the Desert', null, 'EX', '2003-04-18', 53, 24139),
  ('ADV Expansion Pack', null, 'EX', '2003-01-31', 55, 24129),
  ('Mudkip Constructed Starter Deck', null, 'EX', '2003-01-31', 19, 24131),
  ('Torchic Constructed Starter Deck', null, 'EX', '2003-01-31', 19, 24132),
  ('Treecko Constructed Starter Deck', null, 'EX', '2003-01-31', 19, 24133),
  ('ADV-P Promotional cards', null, 'EX', '2003-01-01', 63, 24140),
  ('PLAY Promotional cards', null, 'EX', '2003-01-01', 32, 24155),
  ('Mysterious Mountains', null, 'Wizards', '2002-10-04', 91, 23734),
  ('Split Earth', null, 'Wizards', '2002-08-23', 91, 23733),
  ('Theater Limited VS Pack', null, 'Wizards', '2002-07-13', 18, 24150),
  ('Wind from the Sea', null, 'Wizards', '2002-05-24', 90, 23732),
  ('The Town on No Map', null, 'Wizards', '2002-03-08', 92, 23731),
  ('McDonald''s Pokémon-e Minimum Pack', null, 'Wizards', '2002-01-26', 18, 24156),
  ('T Promotional cards', null, 'Wizards', '2002-01-01', 24, 24157),
  ('Base Expansion Pack', null, 'Wizards', '2001-12-01', 128, 23730),
  ('Pokémon-e Starter Deck', null, 'Wizards', '2001-12-01', 29, 24167),
  ('Pokémon Web', null, 'Wizards', '2001-10-20', 47, 24141),
  ('Pokémon VS', null, 'Wizards', '2001-08-19', 142, 24180),
  ('J Promotional cards', null, 'Wizards', '2001-08-01', 2, 24142),
  ('P Promotional cards', null, 'Wizards', '2001-07-01', 47, 24143),
  ('Darkness, and to Light...', null, 'Wizards', '2001-04-20', 1, 23729),
  ('Intro Pack Neo (Chikorita)', null, 'Wizards', '2001-04-06', 30, 24160),
  ('Intro Pack Neo (Totodile)', null, 'Wizards', '2001-04-06', 30, 24161),
  ('Awakening Legends', null, 'Wizards', '2000-11-23', 57, 23720),
  ('Neo Premium File 3', 'NPF3', 'Wizards', '2000-11-23', 9, 24018),
  ('Crossing the Ruins...', null, 'Wizards', '2000-07-07', 57, 23728),
  ('Neo Premium File 2', 'NPF2', 'Wizards', '2000-07-07', 9, 24017),
  ('Gold, Silver, to a New World...', null, 'Wizards', '2000-02-04', 96, 23727),
  ('Neo Premium File 1', 'NPF1', 'Wizards', '1999-12-10', 9, 24013),
  ('Intro Pack (Bulbasaur)', null, 'Wizards', '1999-07-30', 40, 24168),
  ('Intro Pack (Squirtle)', null, 'Wizards', '1999-07-30', 40, 24169),
  ('Southern Island', 'SI', 'Wizards', '1999-07-30', 18, 24019),
  ('Quick Starter Gift Set (Green Deck)', null, 'Wizards', '1998-12-01', 26, 24597),
  ('Quick Starter Gift Set (Red Deck)', null, 'Wizards', '1998-12-01', 24, 24598),
  ('Leaders'' Stadium', null, 'Wizards', '1998-10-24', 96, 23725),
  ('Player Placement Trainer Promos', 'No.PROMO', 'Wizards', '1998-08-01', 2, 24494),
  ('City Gym Decks', null, 'Wizards', '1998-07-25', 124, 24175),
  ('Challenge from the Darkness', null, 'Wizards', '1998-06-25', 99, 23726),
  ('Rocket Gang', null, 'Wizards', '1997-11-21', 65, 23724),
  ('Mystery of the Fossils', null, 'Wizards', '1997-06-21', 48, 23723),
  ('Pokémon Jungle', null, 'Wizards', '1997-03-05', 48, 23722),
  ('Expansion Pack', null, 'Wizards', '1996-10-20', 102, 23721),
  ('Expansion Pack (No Rarity)', null, 'Wizards', '1996-10-20', 96, 23740),
  ('64 Mario Stadium Best Photo Contest', null, null, null, 5, 24197),
  ('Battle Road', null, null, null, 22, 24199),
  ('Champion Road (promo)', null, null, null, 6, 24201),
  ('CoroCoro Promotional Cards', null, null, null, 51, 24194),
  ('Elementary School Competition', null, null, null, 4, 24196),
  ('Gym Challenge', null, null, null, 21, 24202),
  ('How I Became a Pokémon Card', null, null, null, 6, 24195),
  ('Limited Collection Master Battle Set', null, null, null, null, 24489),
  ('Pokémon Card Design Contest', null, null, null, 6, 24203),
  ('Pokémon Card Fan Club', null, null, null, 10, 24204),
  ('Pokémon Card Information Promotional cards', null, null, null, 3, 24198),
  ('Unnumbered Promotional cards', null, null, null, 81, 24172),
  ('Unnumbered World Championships', null, null, null, 6, 24205),
  ('Vending Machine cards Series 1 (Blue)', null, null, null, 36, 24206),
  ('Vending Machine cards Series 2 (Red)', null, null, null, 36, 24207),
  ('Vending Machine cards Series 3 (Green)', null, null, null, 5, 24208),
  ('World Hobby Fair', null, null, null, 8, 24200)
) as v(nom, code, bloc, date_sortie, nb_cartes, groupe)
left join public.bloc b on b.nom = v.bloc;

-- Produits scellés et boosters japonais.
insert into public.produit (nom, statut, id_type_item, id_serie, image_url, created_by)
select v.nom, 'approved', t.id_type_item, s.id_serie, v.image_url, null
from (values
  ('Display Aura Seeker', 'Display', 24956, 'https://tcgplayer-cdn.tcgplayer.com/product/735156_400w.jpg'),
  ('Booster Aura Seeker', 'Booster', 24956, 'https://tcgplayer-cdn.tcgplayer.com/product/735157_400w.jpg'),
  ('Mega Feraligatr ex, Mega Dragonite ex & Mega Gengar ex Special Deck Set', 'Scellé', 24945, 'https://tcgplayer-cdn.tcgplayer.com/product/732941_400w.jpg'),
  ('30th CELEBRATION FUTURISTIC BOX', 'Scellé', 24721, 'https://tcgplayer-cdn.tcgplayer.com/product/696837_400w.jpg'),
  ('Display MEGA Expansion 30th Celebration', 'Display', 24721, 'https://tcgplayer-cdn.tcgplayer.com/product/718620_400w.jpg'),
  ('Booster MEGA Expansion 30th Celebration', 'Booster', 24721, 'https://tcgplayer-cdn.tcgplayer.com/product/718621_400w.jpg'),
  ('30th CELEBRATION Premium Deck Set Espeon & Umbreon', 'Scellé', 24856, 'https://tcgplayer-cdn.tcgplayer.com/product/716802_400w.jpg'),
  ('Display Storm Emeralda', 'Display', 24791, 'https://tcgplayer-cdn.tcgplayer.com/product/709110_400w.jpg'),
  ('Booster Storm Emeralda', 'Booster', 24791, 'https://tcgplayer-cdn.tcgplayer.com/product/709111_400w.jpg'),
  ('Starter Set ex Eevee ex', 'Scellé', 24793, 'https://tcgplayer-cdn.tcgplayer.com/product/709112_400w.jpg'),
  ('Starter Set ex Meowscarada ex', 'Scellé', 24794, 'https://tcgplayer-cdn.tcgplayer.com/product/709113_400w.jpg'),
  ('Starter Set ex Zoroark ex', 'Scellé', 24792, 'https://tcgplayer-cdn.tcgplayer.com/product/709114_400w.jpg'),
  ('Booster Abyss Eye', 'Booster', 24711, 'https://tcgplayer-cdn.tcgplayer.com/product/695111_400w.jpg'),
  ('Display Abyss Eye', 'Display', 24711, 'https://tcgplayer-cdn.tcgplayer.com/product/695112_400w.jpg'),
  ('Display Ninja Spinner', 'Display', 24653, 'https://tcgplayer-cdn.tcgplayer.com/product/683774_400w.jpg'),
  ('Booster Ninja Spinner', 'Booster', 24653, 'https://tcgplayer-cdn.tcgplayer.com/product/683776_400w.jpg'),
  ('Display Nihil Zero', 'Display', 24600, 'https://tcgplayer-cdn.tcgplayer.com/product/674449_400w.jpg'),
  ('Booster Nihil Zero', 'Booster', 24600, 'https://tcgplayer-cdn.tcgplayer.com/product/674454_400w.jpg'),
  ('Mega Special Card Set: Mega Gallade ex', 'Scellé', 24600, 'https://tcgplayer-cdn.tcgplayer.com/product/674457_400w.jpg'),
  ('Start Deck 100 Battle Collection', 'Scellé', 24567, 'https://tcgplayer-cdn.tcgplayer.com/product/670145_400w.jpg'),
  ('Display MEGA Dream ex', 'Display', 24499, 'https://tcgplayer-cdn.tcgplayer.com/product/666254_400w.jpg'),
  ('Booster MEGA Dream ex', 'Booster', 24499, 'https://tcgplayer-cdn.tcgplayer.com/product/666255_400w.jpg'),
  ('Display Inferno X', 'Display', 24459, 'https://tcgplayer-cdn.tcgplayer.com/product/655968_400w.jpg'),
  ('Booster Inferno X', 'Booster', 24459, 'https://tcgplayer-cdn.tcgplayer.com/product/655970_400w.jpg'),
  ('Starter Set MEGA Mega Gengar ex', 'Scellé', 24444, 'https://tcgplayer-cdn.tcgplayer.com/product/653844_400w.jpg'),
  ('MEGA Starter Set Mega Diancie ex', 'Scellé', 24445, 'https://tcgplayer-cdn.tcgplayer.com/product/653859_400w.jpg'),
  ('McDonald''s Japan Promo Booster (2025)', 'Booster', 24423, 'https://tcgplayer-cdn.tcgplayer.com/product/651131_400w.jpg'),
  ('30th Celebration Card Set: Bulbasaur, Charmander, & Squirtle', 'Scellé', 24423, 'https://tcgplayer-cdn.tcgplayer.com/product/723652_400w.jpg'),
  ('30th Celebration Card Set: Chikorita, Cyndaquil, & Totodile', 'Scellé', 24423, 'https://tcgplayer-cdn.tcgplayer.com/product/723653_400w.jpg'),
  ('30th Celebration Card Set: Treecko, Torchic, & Mudkip', 'Scellé', 24423, 'https://tcgplayer-cdn.tcgplayer.com/product/723654_400w.jpg'),
  ('30th Celebration Card Set: Turtwig, Chimchar, & Piplup', 'Scellé', 24423, 'https://tcgplayer-cdn.tcgplayer.com/product/723655_400w.jpg'),
  ('30th Celebration Card Set: Snivy, Tepig, & Oshawott', 'Scellé', 24423, 'https://tcgplayer-cdn.tcgplayer.com/product/723656_400w.jpg'),
  ('30th Celebration Card Set: Chespin, Fennekin, & Froakie', 'Scellé', 24423, 'https://tcgplayer-cdn.tcgplayer.com/product/723657_400w.jpg'),
  ('30th Celebration Card Set: Rowlet, Litten, & Popplio', 'Scellé', 24423, 'https://tcgplayer-cdn.tcgplayer.com/product/723658_400w.jpg'),
  ('30th Celebration Card Set: Grookey, Scorbunny, & Sobble', 'Scellé', 24423, 'https://tcgplayer-cdn.tcgplayer.com/product/723659_400w.jpg'),
  ('30th Celebration Card Set: Sprigatito, Fuecoco, & Quaxly', 'Scellé', 24423, 'https://tcgplayer-cdn.tcgplayer.com/product/723660_400w.jpg'),
  ('Booster Mega Brave', 'Booster', 24399, 'https://tcgplayer-cdn.tcgplayer.com/product/647498_400w.jpg'),
  ('Display Mega Brave', 'Display', 24399, 'https://tcgplayer-cdn.tcgplayer.com/product/647500_400w.jpg'),
  ('Booster Mega Symphonia', 'Booster', 24400, 'https://tcgplayer-cdn.tcgplayer.com/product/647499_400w.jpg'),
  ('Display Mega Symphonia', 'Display', 24400, 'https://tcgplayer-cdn.tcgplayer.com/product/647501_400w.jpg'),
  ('Premium Trainer Box MEGA', 'Scellé', 24972, 'https://tcgplayer-cdn.tcgplayer.com/product/648589_400w.jpg'),
  ('Booster Black Bolt', 'Booster', 24349, 'https://tcgplayer-cdn.tcgplayer.com/product/636736_400w.jpg'),
  ('Booster Deluxe Black Bolt', 'Booster', 24349, 'https://tcgplayer-cdn.tcgplayer.com/product/636739_400w.jpg'),
  ('Display Black Bolt', 'Display', 24349, 'https://tcgplayer-cdn.tcgplayer.com/product/637384_400w.jpg'),
  ('Black Bolt & White Flare Card File Set', 'Scellé', 24349, 'https://tcgplayer-cdn.tcgplayer.com/product/637445_400w.jpg'),
  ('Display Deluxe Black Bolt', 'Display', 24349, null),
  ('Booster White Flare', 'Booster', 24350, 'https://tcgplayer-cdn.tcgplayer.com/product/636737_400w.jpg'),
  ('Booster Deluxe White Flare', 'Booster', 24350, 'https://tcgplayer-cdn.tcgplayer.com/product/636738_400w.jpg'),
  ('Display White Flare', 'Display', 24350, 'https://tcgplayer-cdn.tcgplayer.com/product/637386_400w.jpg'),
  ('Display Deluxe White Flare', 'Display', 24350, null),
  ('Display The Glory of Team Rocket', 'Display', 24310, 'https://tcgplayer-cdn.tcgplayer.com/product/629197_400w.jpg'),
  ('Booster The Glory of Team Rocket', 'Booster', 24310, 'https://tcgplayer-cdn.tcgplayer.com/product/629198_400w.jpg'),
  ('Glory of Team Rocket Gang Briefcase', 'Scellé', 24310, 'https://tcgplayer-cdn.tcgplayer.com/product/690290_400w.jpg'),
  ('Display Heat Wave Arena', 'Display', 24260, 'https://tcgplayer-cdn.tcgplayer.com/product/623310_400w.jpg'),
  ('Booster Heat Wave Arena', 'Booster', 24260, 'https://tcgplayer-cdn.tcgplayer.com/product/623311_400w.jpg'),
  ('ex Starter Set Marnie''s Morpeko & Grimmsnarl ex', 'Scellé', 24231, 'https://tcgplayer-cdn.tcgplayer.com/product/619294_400w.jpg'),
  ('ex Starter Set Steven''s Beldum & Metagross ex', 'Scellé', 24230, 'https://tcgplayer-cdn.tcgplayer.com/product/619293_400w.jpg'),
  ('Booster Battle Partners', 'Booster', 24173, 'https://tcgplayer-cdn.tcgplayer.com/product/614703_400w.jpg'),
  ('Collection File Set N', 'Scellé', 24173, 'https://tcgplayer-cdn.tcgplayer.com/product/614705_400w.jpg'),
  ('Collection File Set Lillie', 'Scellé', 24173, 'https://tcgplayer-cdn.tcgplayer.com/product/614706_400w.jpg'),
  ('Display Battle Partners', 'Display', 24173, 'https://tcgplayer-cdn.tcgplayer.com/product/614707_400w.jpg'),
  ('Battle Partners Deck Build Box', 'Scellé', 24174, 'https://tcgplayer-cdn.tcgplayer.com/product/614704_400w.jpg'),
  ('Display Terastal Fest ex', 'Display', 23909, 'https://tcgplayer-cdn.tcgplayer.com/product/603428_400w.jpg'),
  ('Booster Terastal Fest ex', 'Booster', 23909, 'https://tcgplayer-cdn.tcgplayer.com/product/603429_400w.jpg'),
  ('Generations Start Deck - Pikachu ex & Snorlax ex', 'Scellé', 24324, 'https://tcgplayer-cdn.tcgplayer.com/product/643132_400w.jpg'),
  ('Generations Start Deck - Lugia ex & Tyranitar ex', 'Scellé', 24324, 'https://tcgplayer-cdn.tcgplayer.com/product/643133_400w.jpg'),
  ('Generations Start Deck - Kyogre ex & Blaziken ex', 'Scellé', 24324, 'https://tcgplayer-cdn.tcgplayer.com/product/643134_400w.jpg'),
  ('Generations Start Deck - Dialga ex & Lucario ex', 'Scellé', 24324, 'https://tcgplayer-cdn.tcgplayer.com/product/643135_400w.jpg'),
  ('Generations Start Deck - Reshiram ex & Amoonguss ex', 'Scellé', 24324, 'https://tcgplayer-cdn.tcgplayer.com/product/643136_400w.jpg'),
  ('Generations Start Deck - Xerneas ex & Noivern ex', 'Scellé', 24324, 'https://tcgplayer-cdn.tcgplayer.com/product/643137_400w.jpg'),
  ('Generations Start Deck - Tapu Koko ex & Mimikyu ex', 'Scellé', 24324, 'https://tcgplayer-cdn.tcgplayer.com/product/643138_400w.jpg'),
  ('Generations Start Deck - Zacian ex & Alcremie ex', 'Scellé', 24324, 'https://tcgplayer-cdn.tcgplayer.com/product/643139_400w.jpg'),
  ('Generations Start Deck - Koraidon ex & Paldean Clodsire ex', 'Scellé', 24324, 'https://tcgplayer-cdn.tcgplayer.com/product/643140_400w.jpg'),
  ('Start Deck Generations Special Battle Set', 'Scellé', 24324, 'https://tcgplayer-cdn.tcgplayer.com/product/656152_400w.jpg'),
  ('Booster Super Electric Breaker', 'Booster', 23777, 'https://tcgplayer-cdn.tcgplayer.com/product/587727_400w.jpg'),
  ('Display Super Electric Breaker', 'Display', 23777, 'https://tcgplayer-cdn.tcgplayer.com/product/587728_400w.jpg'),
  ('2024 Pokémon Japan Illustration Contest Promo 3-Card Pack', 'Booster', 23779, 'https://tcgplayer-cdn.tcgplayer.com/product/628278_400w.jpg'),
  ('Yu Nagaba x Pokémon - Eevee''s Special Promo Pack', 'Booster', 23779, 'https://tcgplayer-cdn.tcgplayer.com/product/735430_400w.jpg'),
  ('Display Paradise Dragona', 'Display', 23604, 'https://tcgplayer-cdn.tcgplayer.com/product/580709_400w.jpg'),
  ('Booster Paradise Dragona', 'Booster', 23604, 'https://tcgplayer-cdn.tcgplayer.com/product/580710_400w.jpg'),
  ('Ceruledge ex Stellar Tera Type Starter Set', 'Scellé', 23793, 'https://tcgplayer-cdn.tcgplayer.com/product/593910_400w.jpg'),
  ('Sylveon ex Stellar Tera Type Starter Set', 'Scellé', 23798, 'https://tcgplayer-cdn.tcgplayer.com/product/593911_400w.jpg'),
  ('Special BOX Pokémon Center Tohoku', 'Scellé', 24425, 'https://tcgplayer-cdn.tcgplayer.com/product/650419_400w.jpg'),
  ('Special BOX Pokémon Center Hiroshima', 'Scellé', 24425, 'https://tcgplayer-cdn.tcgplayer.com/product/650760_400w.jpg'),
  ('Special BOX Pokémon Center Fukuoka', 'Scellé', 24425, 'https://tcgplayer-cdn.tcgplayer.com/product/657845_400w.jpg'),
  ('Pokémon the Movie: Secrets of the Jungle Koko Box', 'Scellé', 24425, 'https://tcgplayer-cdn.tcgplayer.com/product/659614_400w.jpg'),
  ('Pokémon Go Special BOX', 'Scellé', 24425, 'https://tcgplayer-cdn.tcgplayer.com/product/688627_400w.jpg'),
  ('Stellar Miracle Deck Build Box', 'Scellé', 23615, 'https://tcgplayer-cdn.tcgplayer.com/product/565215_400w.jpg'),
  ('Booster Stellar Miracle', 'Booster', 23615, 'https://tcgplayer-cdn.tcgplayer.com/product/565216_400w.jpg'),
  ('Display Stellar Miracle', 'Display', 23615, 'https://tcgplayer-cdn.tcgplayer.com/product/565217_400w.jpg'),
  ('Display Night Wanderer', 'Display', 23603, 'https://tcgplayer-cdn.tcgplayer.com/product/565218_400w.jpg'),
  ('Booster Night Wanderer', 'Booster', 23603, 'https://tcgplayer-cdn.tcgplayer.com/product/565219_400w.jpg'),
  ('Chien-Pao ex Battle Master Deck', 'Scellé', 23795, 'https://tcgplayer-cdn.tcgplayer.com/product/593967_400w.jpg'),
  ('Terastal Charizard ex Battle Master Deck', 'Scellé', 23796, 'https://tcgplayer-cdn.tcgplayer.com/product/593968_400w.jpg'),
  ('Booster Transformation Mask', 'Booster', 23614, 'https://tcgplayer-cdn.tcgplayer.com/product/565220_400w.jpg'),
  ('Display Transformation Mask', 'Display', 23614, 'https://tcgplayer-cdn.tcgplayer.com/product/565221_400w.jpg'),
  ('Display Crimson Haze', 'Display', 23602, 'https://tcgplayer-cdn.tcgplayer.com/product/565226_400w.jpg'),
  ('Booster Crimson Haze', 'Booster', 23602, 'https://tcgplayer-cdn.tcgplayer.com/product/565227_400w.jpg'),
  ('Battle Academy', 'Scellé', 23822, 'https://tcgplayer-cdn.tcgplayer.com/product/594378_400w.jpg'),
  ('Anytime, Anywhere Battle Academy', 'Scellé', 23822, 'https://tcgplayer-cdn.tcgplayer.com/product/594590_400w.jpg'),
  ('Ancient Koraidon ex Starter Deck & Build Set', 'Scellé', 23810, 'https://tcgplayer-cdn.tcgplayer.com/product/593969_400w.jpg'),
  ('Future Miraidon ex Starter Deck & Build Set', 'Scellé', 23811, 'https://tcgplayer-cdn.tcgplayer.com/product/593970_400w.jpg'),
  ('Booster Wild Force', 'Booster', 23612, 'https://tcgplayer-cdn.tcgplayer.com/product/565224_400w.jpg'),
  ('Display Wild Force', 'Display', 23612, 'https://tcgplayer-cdn.tcgplayer.com/product/565225_400w.jpg'),
  ('Display Cyber Judge', 'Display', 23613, 'https://tcgplayer-cdn.tcgplayer.com/product/565222_400w.jpg'),
  ('Booster Cyber Judge', 'Booster', 23613, 'https://tcgplayer-cdn.tcgplayer.com/product/565223_400w.jpg'),
  ('Display Shiny Treasure ex', 'Display', 23601, 'https://tcgplayer-cdn.tcgplayer.com/product/565232_400w.jpg'),
  ('Booster Shiny Treasure ex', 'Booster', 23601, 'https://tcgplayer-cdn.tcgplayer.com/product/565233_400w.jpg'),
  ('Venusaur, Charizard & Blastoise Special Deck Set ex', 'Scellé', 23812, 'https://tcgplayer-cdn.tcgplayer.com/product/594075_400w.jpg'),
  ('Booster Ancient Roar', 'Booster', 23610, 'https://tcgplayer-cdn.tcgplayer.com/product/565230_400w.jpg'),
  ('Display Ancient Roar', 'Display', 23610, 'https://tcgplayer-cdn.tcgplayer.com/product/565231_400w.jpg'),
  ('Display Future Flash', 'Display', 23611, 'https://tcgplayer-cdn.tcgplayer.com/product/565228_400w.jpg'),
  ('Booster Future Flash', 'Booster', 23611, 'https://tcgplayer-cdn.tcgplayer.com/product/565229_400w.jpg'),
  ('Mewtwo ex Terastal Starter Set', 'Scellé', 23799, 'https://tcgplayer-cdn.tcgplayer.com/product/594100_400w.jpg'),
  ('Skeledirge ex Terastal Starter Deck', 'Scellé', 23800, 'https://tcgplayer-cdn.tcgplayer.com/product/594101_400w.jpg'),
  ('Booster Raging Surf', 'Booster', 23600, 'https://tcgplayer-cdn.tcgplayer.com/product/565234_400w.jpg'),
  ('Display Raging Surf', 'Display', 23600, 'https://tcgplayer-cdn.tcgplayer.com/product/565235_400w.jpg'),
  ('Ruler of the Black Flame Deck Build Box', 'Scellé', 23801, 'https://tcgplayer-cdn.tcgplayer.com/product/594102_400w.jpg'),
  ('Display Ruler of the Black Flame', 'Display', 23609, 'https://tcgplayer-cdn.tcgplayer.com/product/565236_400w.jpg'),
  ('Booster Ruler of the Black Flame', 'Booster', 23609, 'https://tcgplayer-cdn.tcgplayer.com/product/565237_400w.jpg'),
  ('2023 World Championships Yokohama Deck: Pikachu ex', 'Scellé', 23802, 'https://tcgplayer-cdn.tcgplayer.com/product/594103_400w.jpg'),
  ('ex Start Deck Grass Junaiper', 'Scellé', 23803, 'https://tcgplayer-cdn.tcgplayer.com/product/594594_400w.jpg'),
  ('ex Start Deck Fire Victini', 'Scellé', 23803, 'https://tcgplayer-cdn.tcgplayer.com/product/594595_400w.jpg'),
  ('ex Start Deck Water Gekkouga', 'Scellé', 23803, 'https://tcgplayer-cdn.tcgplayer.com/product/594596_400w.jpg'),
  ('ex Start Deck Lightning Miraidon', 'Scellé', 23803, 'https://tcgplayer-cdn.tcgplayer.com/product/594597_400w.jpg'),
  ('ex Start Deck Psychic Pixy', 'Scellé', 23803, 'https://tcgplayer-cdn.tcgplayer.com/product/594598_400w.jpg'),
  ('ex Start Deck Fighting Koraidon', 'Scellé', 23803, 'https://tcgplayer-cdn.tcgplayer.com/product/594599_400w.jpg'),
  ('ex Start Deck Darkness Hellgar', 'Scellé', 23803, 'https://tcgplayer-cdn.tcgplayer.com/product/594600_400w.jpg'),
  ('ex Start Deck Metal Melmetal', 'Scellé', 23803, 'https://tcgplayer-cdn.tcgplayer.com/product/594601_400w.jpg'),
  ('ex Start Deck Terastal Kairyu', 'Scellé', 23803, 'https://tcgplayer-cdn.tcgplayer.com/product/594602_400w.jpg'),
  ('ex Start Deck Terastal Yokubarisu', 'Scellé', 23803, 'https://tcgplayer-cdn.tcgplayer.com/product/594603_400w.jpg'),
  ('Booster Pokémon Card 151', 'Booster', 23599, 'https://tcgplayer-cdn.tcgplayer.com/product/565242_400w.jpg'),
  ('Display Pokémon Card 151', 'Display', 23599, 'https://tcgplayer-cdn.tcgplayer.com/product/565243_400w.jpg'),
  ('Pokémon Card 151 Card File Set - Venusaur, Charizard, Blastoise', 'Scellé', 23599, 'https://tcgplayer-cdn.tcgplayer.com/product/618704_400w.jpg'),
  ('Pokémon Card 151 Card File Set - Poke Ball', 'Scellé', 23599, 'https://tcgplayer-cdn.tcgplayer.com/product/618706_400w.jpg'),
  ('ex Special Set', 'Scellé', 23804, 'https://tcgplayer-cdn.tcgplayer.com/product/594104_400w.jpg'),
  ('Display Clay Burst', 'Display', 23608, 'https://tcgplayer-cdn.tcgplayer.com/product/565240_400w.jpg'),
  ('Booster Clay Burst', 'Booster', 23608, 'https://tcgplayer-cdn.tcgplayer.com/product/565241_400w.jpg'),
  ('Booster Snow Hazard', 'Booster', 23607, 'https://tcgplayer-cdn.tcgplayer.com/product/565238_400w.jpg'),
  ('Display Snow Hazard', 'Display', 23607, 'https://tcgplayer-cdn.tcgplayer.com/product/565239_400w.jpg'),
  ('ex Starter Set Pikachu ex & Pawmot', 'Scellé', 23805, 'https://tcgplayer-cdn.tcgplayer.com/product/594169_400w.jpg'),
  ('Display Triplet Beat', 'Display', 23598, 'https://tcgplayer-cdn.tcgplayer.com/product/565248_400w.jpg'),
  ('Booster Triplet Beat', 'Booster', 23598, 'https://tcgplayer-cdn.tcgplayer.com/product/565249_400w.jpg'),
  ('Triple Starter Deck Set VMAX', 'Scellé', 24468, 'https://tcgplayer-cdn.tcgplayer.com/product/656429_400w.jpg'),
  ('Pokémon Card Game Classic', 'Scellé', 23818, 'https://tcgplayer-cdn.tcgplayer.com/product/594593_400w.jpg'),
  ('ex Starter Set Fuecoco & Ampharos ex', 'Scellé', 23809, 'https://tcgplayer-cdn.tcgplayer.com/product/594376_400w.jpg'),
  ('ex Starter Set Quaxly & Mimikyu ex', 'Scellé', 23808, 'https://tcgplayer-cdn.tcgplayer.com/product/594377_400w.jpg'),
  ('ex Starter Set Sprigatito & Lucario ex', 'Scellé', 23807, 'https://tcgplayer-cdn.tcgplayer.com/product/594375_400w.jpg'),
  ('Premium Trainer Box ex', 'Scellé', 23806, 'https://tcgplayer-cdn.tcgplayer.com/product/594110_400w.jpg'),
  ('Booster Scarlet ex', 'Booster', 23605, 'https://tcgplayer-cdn.tcgplayer.com/product/565246_400w.jpg'),
  ('Display Scarlet ex', 'Display', 23605, 'https://tcgplayer-cdn.tcgplayer.com/product/565247_400w.jpg'),
  ('Display Violet ex', 'Display', 23606, 'https://tcgplayer-cdn.tcgplayer.com/product/565244_400w.jpg'),
  ('Booster Violet ex', 'Booster', 23606, 'https://tcgplayer-cdn.tcgplayer.com/product/565245_400w.jpg'),
  ('Display VSTAR Universe', 'Display', 23645, 'https://tcgplayer-cdn.tcgplayer.com/product/565252_400w.jpg'),
  ('Booster VSTAR Universe', 'Booster', 23645, 'https://tcgplayer-cdn.tcgplayer.com/product/565253_400w.jpg'),
  ('Display Paradigm Trigger', 'Display', 23632, 'https://tcgplayer-cdn.tcgplayer.com/product/565250_400w.jpg'),
  ('Booster Paradigm Trigger', 'Booster', 23632, 'https://tcgplayer-cdn.tcgplayer.com/product/565251_400w.jpg'),
  ('Booster Incandescent Arcana', 'Booster', 23642, 'https://tcgplayer-cdn.tcgplayer.com/product/574875_400w.jpg'),
  ('Display Incandescent Arcana', 'Display', 23642, 'https://tcgplayer-cdn.tcgplayer.com/product/574876_400w.jpg'),
  ('Booster Lost Abyss', 'Booster', 23631, 'https://tcgplayer-cdn.tcgplayer.com/product/574878_400w.jpg'),
  ('Display Lost Abyss', 'Display', 23631, 'https://tcgplayer-cdn.tcgplayer.com/product/574954_400w.jpg'),
  ('Lost Abyss Special Set', 'Scellé', 23631, 'https://tcgplayer-cdn.tcgplayer.com/product/618176_400w.jpg'),
  ('Booster Pokémon GO', 'Booster', 23641, 'https://tcgplayer-cdn.tcgplayer.com/product/575039_400w.jpg'),
  ('Display Pokémon GO', 'Display', 23641, 'https://tcgplayer-cdn.tcgplayer.com/product/575040_400w.jpg'),
  ('Pokémon Go Card File Set - Pokémon Go Teams', 'Scellé', 23641, 'https://tcgplayer-cdn.tcgplayer.com/product/627702_400w.jpg'),
  ('Booster Dark Phantasma', 'Booster', 23640, 'https://tcgplayer-cdn.tcgplayer.com/product/575041_400w.jpg'),
  ('Display Dark Phantasma', 'Display', 23640, 'https://tcgplayer-cdn.tcgplayer.com/product/575042_400w.jpg'),
  ('Display Time Gazer', 'Display', 23629, 'https://tcgplayer-cdn.tcgplayer.com/product/571832_400w.jpg'),
  ('Booster Time Gazer', 'Booster', 23629, 'https://tcgplayer-cdn.tcgplayer.com/product/571833_400w.jpg'),
  ('Booster Space Juggler', 'Booster', 23630, 'https://tcgplayer-cdn.tcgplayer.com/product/575035_400w.jpg'),
  ('Display Space Juggler', 'Display', 23630, 'https://tcgplayer-cdn.tcgplayer.com/product/575036_400w.jpg'),
  ('Booster Battle Region', 'Booster', 23639, 'https://tcgplayer-cdn.tcgplayer.com/product/565254_400w.jpg'),
  ('Display Battle Region', 'Display', 23639, 'https://tcgplayer-cdn.tcgplayer.com/product/565255_400w.jpg'),
  ('Display Star Birth', 'Display', 23628, 'https://tcgplayer-cdn.tcgplayer.com/product/565256_400w.jpg'),
  ('Booster Star Birth', 'Booster', 23628, 'https://tcgplayer-cdn.tcgplayer.com/product/565257_400w.jpg'),
  ('VStar Premium Trainer Box', 'Scellé', 23837, 'https://tcgplayer-cdn.tcgplayer.com/product/678055_400w.jpg'),
  ('Start Deck 100 Display', 'Scellé', 23859, 'https://tcgplayer-cdn.tcgplayer.com/product/644826_400w.jpg'),
  ('Start Deck 100', 'Scellé', 23859, 'https://tcgplayer-cdn.tcgplayer.com/product/644827_400w.jpg'),
  ('Booster VMAX Climax', 'Booster', 23644, 'https://tcgplayer-cdn.tcgplayer.com/product/565258_400w.jpg'),
  ('Display VMAX Climax', 'Display', 23644, 'https://tcgplayer-cdn.tcgplayer.com/product/565259_400w.jpg'),
  ('25th Anniversary Golden Box', 'Scellé', 23838, 'https://tcgplayer-cdn.tcgplayer.com/product/647455_400w.jpg'),
  ('Display 25th Anniversary Collection', 'Display', 23638, 'https://tcgplayer-cdn.tcgplayer.com/product/565260_400w.jpg'),
  ('Booster 25th Anniversary Collection', 'Booster', 23638, 'https://tcgplayer-cdn.tcgplayer.com/product/565261_400w.jpg'),
  ('Promo Card 25th Anniversary Collection Booster Pack', 'Booster', 23847, 'https://tcgplayer-cdn.tcgplayer.com/product/657880_400w.jpg'),
  ('Display Fusion Arts', 'Display', 23627, 'https://tcgplayer-cdn.tcgplayer.com/product/565262_400w.jpg'),
  ('Booster Fusion Arts', 'Booster', 23627, 'https://tcgplayer-cdn.tcgplayer.com/product/565263_400w.jpg'),
  ('Display Skyscraping Perfection', 'Display', 23625, 'https://tcgplayer-cdn.tcgplayer.com/product/565344_400w.jpg'),
  ('Booster Skyscraping Perfection', 'Booster', 23625, 'https://tcgplayer-cdn.tcgplayer.com/product/565345_400w.jpg'),
  ('Booster Blue Sky Stream', 'Booster', 23626, 'https://tcgplayer-cdn.tcgplayer.com/product/565342_400w.jpg'),
  ('Display Blue Sky Stream', 'Display', 23626, 'https://tcgplayer-cdn.tcgplayer.com/product/565343_400w.jpg'),
  ('Gengar VMAX & Inteleon VMAX High-Class Deck Double Box', 'Scellé', 23826, 'https://tcgplayer-cdn.tcgplayer.com/product/736372_400w.jpg'),
  ('Booster Eevee Heroes', 'Booster', 23637, 'https://tcgplayer-cdn.tcgplayer.com/product/565350_400w.jpg'),
  ('Display Eevee Heroes', 'Display', 23637, 'https://tcgplayer-cdn.tcgplayer.com/product/565351_400w.jpg'),
  ('Eevee Heroes VMAX Special Set', 'Scellé', 23637, 'https://tcgplayer-cdn.tcgplayer.com/product/606718_400w.jpg'),
  ('Eevee Heroes Gym Box', 'Scellé', 23637, 'https://tcgplayer-cdn.tcgplayer.com/product/608794_400w.jpg'),
  ('Display Silver Lance', 'Display', 23623, 'https://tcgplayer-cdn.tcgplayer.com/product/565348_400w.jpg'),
  ('Booster Silver Lance', 'Booster', 23623, 'https://tcgplayer-cdn.tcgplayer.com/product/565349_400w.jpg'),
  ('Booster Jet-Black Spirit', 'Booster', 23624, 'https://tcgplayer-cdn.tcgplayer.com/product/565346_400w.jpg'),
  ('Display Jet-Black Spirit', 'Display', 23624, 'https://tcgplayer-cdn.tcgplayer.com/product/565347_400w.jpg'),
  ('Display Peerless Fighters', 'Display', 23636, 'https://tcgplayer-cdn.tcgplayer.com/product/565362_400w.jpg'),
  ('Booster Peerless Fighters', 'Booster', 23636, 'https://tcgplayer-cdn.tcgplayer.com/product/565363_400w.jpg'),
  ('Matchless Fighters Klara and Avery Set', 'Scellé', 23636, 'https://tcgplayer-cdn.tcgplayer.com/product/638076_400w.jpg'),
  ('Booster Single Strike Master', 'Booster', 23621, 'https://tcgplayer-cdn.tcgplayer.com/product/565360_400w.jpg'),
  ('Display Single Strike Master', 'Display', 23621, 'https://tcgplayer-cdn.tcgplayer.com/product/565361_400w.jpg'),
  ('Display Rapid Strike Master', 'Display', 23622, 'https://tcgplayer-cdn.tcgplayer.com/product/565358_400w.jpg'),
  ('Booster Rapid Strike Master', 'Booster', 23622, 'https://tcgplayer-cdn.tcgplayer.com/product/565359_400w.jpg'),
  ('Booster Shiny Star V', 'Booster', 23643, 'https://tcgplayer-cdn.tcgplayer.com/product/565366_400w.jpg'),
  ('Display Shiny Star V', 'Display', 23643, 'https://tcgplayer-cdn.tcgplayer.com/product/565369_400w.jpg'),
  ('Display Amazing Volt Tackle', 'Display', 23620, 'https://tcgplayer-cdn.tcgplayer.com/product/565373_400w.jpg'),
  ('Booster Amazing Volt Tackle', 'Booster', 23620, 'https://tcgplayer-cdn.tcgplayer.com/product/565374_400w.jpg'),
  ('Booster Legendary Heartbeat', 'Booster', 23635, 'https://tcgplayer-cdn.tcgplayer.com/product/571834_400w.jpg'),
  ('Display Legendary Heartbeat', 'Display', 23635, 'https://tcgplayer-cdn.tcgplayer.com/product/571836_400w.jpg'),
  ('Booster Infinity Zone', 'Booster', 23619, 'https://tcgplayer-cdn.tcgplayer.com/product/571837_400w.jpg'),
  ('Display Infinity Zone', 'Display', 23619, 'https://tcgplayer-cdn.tcgplayer.com/product/571838_400w.jpg'),
  ('Booster Explosive Walker', 'Booster', 23634, 'https://tcgplayer-cdn.tcgplayer.com/product/571839_400w.jpg'),
  ('Display Explosive Walker', 'Display', 23634, 'https://tcgplayer-cdn.tcgplayer.com/product/571840_400w.jpg'),
  ('Booster Rebellion Crash', 'Booster', 23618, 'https://tcgplayer-cdn.tcgplayer.com/product/574176_400w.jpg'),
  ('Display Rebellion Crash', 'Display', 23618, 'https://tcgplayer-cdn.tcgplayer.com/product/574371_400w.jpg'),
  ('Toxtricity V Special Set', 'Scellé', 23618, 'https://tcgplayer-cdn.tcgplayer.com/product/626514_400w.jpg'),
  ('Booster VMAX Rising', 'Booster', 23633, 'https://tcgplayer-cdn.tcgplayer.com/product/574872_400w.jpg'),
  ('Display VMAX Rising', 'Display', 23633, 'https://tcgplayer-cdn.tcgplayer.com/product/574874_400w.jpg'),
  ('Booster Shield', 'Booster', 23617, 'https://tcgplayer-cdn.tcgplayer.com/product/574870_400w.jpg'),
  ('Display Shield', 'Display', 23617, 'https://tcgplayer-cdn.tcgplayer.com/product/574871_400w.jpg'),
  ('Booster Sword', 'Booster', 23616, 'https://tcgplayer-cdn.tcgplayer.com/product/574619_400w.jpg'),
  ('Display Sword', 'Display', 23616, 'https://tcgplayer-cdn.tcgplayer.com/product/574796_400w.jpg'),
  ('Pokémon Deluxe Stamp Box Set', 'Scellé', 23876, 'https://tcgplayer-cdn.tcgplayer.com/product/627698_400w.jpg'),
  ('Sword and Shield Precious Collector Box', 'Scellé', 23876, 'https://tcgplayer-cdn.tcgplayer.com/product/638934_400w.jpg'),
  ('Booster TAG TEAM GX: Tag All Stars', 'Booster', 23709, 'https://tcgplayer-cdn.tcgplayer.com/product/576963_400w.jpg'),
  ('Display TAG TEAM GX: Tag All Stars', 'Display', 23709, 'https://tcgplayer-cdn.tcgplayer.com/product/576964_400w.jpg'),
  ('TAG TEAM GX: Deck Build Box', 'Scellé', 23709, 'https://tcgplayer-cdn.tcgplayer.com/product/686300_400w.jpg'),
  ('Booster Alter Genesis', 'Booster', 23691, 'https://tcgplayer-cdn.tcgplayer.com/product/576918_400w.jpg'),
  ('Display Alter Genesis', 'Display', 23691, 'https://tcgplayer-cdn.tcgplayer.com/product/576919_400w.jpg'),
  ('Booster Dream League', 'Booster', 23706, 'https://tcgplayer-cdn.tcgplayer.com/product/576956_400w.jpg'),
  ('Display Dream League', 'Display', 23706, 'https://tcgplayer-cdn.tcgplayer.com/product/576957_400w.jpg'),
  ('Booster Remix Bout', 'Booster', 23705, 'https://tcgplayer-cdn.tcgplayer.com/product/576954_400w.jpg'),
  ('Display Remix Bout', 'Display', 23705, 'https://tcgplayer-cdn.tcgplayer.com/product/576955_400w.jpg'),
  ('Booster Miracle Twin', 'Booster', 23690, 'https://tcgplayer-cdn.tcgplayer.com/product/576916_400w.jpg'),
  ('Display Miracle Twin', 'Display', 23690, 'https://tcgplayer-cdn.tcgplayer.com/product/576917_400w.jpg'),
  ('Booster Sky Legend', 'Booster', 23704, 'https://tcgplayer-cdn.tcgplayer.com/product/576952_400w.jpg'),
  ('Display Sky Legend', 'Display', 23704, 'https://tcgplayer-cdn.tcgplayer.com/product/576953_400w.jpg'),
  ('Booster Great Detective Pikachu', 'Booster', 23869, 'https://tcgplayer-cdn.tcgplayer.com/product/656885_400w.jpg'),
  ('Display Great Detective Pikachu', 'Display', 23869, 'https://tcgplayer-cdn.tcgplayer.com/product/656901_400w.jpg'),
  ('Booster GG End', 'Booster', 23703, 'https://tcgplayer-cdn.tcgplayer.com/product/576950_400w.jpg'),
  ('Display GG End', 'Display', 23703, 'https://tcgplayer-cdn.tcgplayer.com/product/576951_400w.jpg'),
  ('Booster Double Blaze', 'Booster', 23689, 'https://tcgplayer-cdn.tcgplayer.com/product/576913_400w.jpg'),
  ('Display Double Blaze', 'Display', 23689, 'https://tcgplayer-cdn.tcgplayer.com/product/576914_400w.jpg'),
  ('Booster Full Metal Wall', 'Booster', 23702, 'https://tcgplayer-cdn.tcgplayer.com/product/576947_400w.jpg'),
  ('Display Full Metal Wall', 'Display', 23702, 'https://tcgplayer-cdn.tcgplayer.com/product/576948_400w.jpg'),
  ('Booster Night Unison', 'Booster', 23701, 'https://tcgplayer-cdn.tcgplayer.com/product/576945_400w.jpg'),
  ('Display Night Unison', 'Display', 23701, 'https://tcgplayer-cdn.tcgplayer.com/product/576946_400w.jpg'),
  ('Booster Tag Bolt', 'Booster', 23688, 'https://tcgplayer-cdn.tcgplayer.com/product/576911_400w.jpg'),
  ('Display Tag Bolt', 'Display', 23688, 'https://tcgplayer-cdn.tcgplayer.com/product/576912_400w.jpg'),
  ('Booster GX Ultra Shiny', 'Booster', 23708, 'https://tcgplayer-cdn.tcgplayer.com/product/576960_400w.jpg'),
  ('Display GX Ultra Shiny', 'Display', 23708, 'https://tcgplayer-cdn.tcgplayer.com/product/576961_400w.jpg'),
  ('Booster Dark Order', 'Booster', 23700, 'https://tcgplayer-cdn.tcgplayer.com/product/576943_400w.jpg'),
  ('Display Dark Order', 'Display', 23700, 'https://tcgplayer-cdn.tcgplayer.com/product/576944_400w.jpg'),
  ('Booster Super-Burst Impact', 'Booster', 23687, 'https://tcgplayer-cdn.tcgplayer.com/product/576909_400w.jpg'),
  ('Display Super-Burst Impact', 'Display', 23687, 'https://tcgplayer-cdn.tcgplayer.com/product/576910_400w.jpg'),
  ('Booster Fairy Rise', 'Booster', 23699, 'https://tcgplayer-cdn.tcgplayer.com/product/576941_400w.jpg'),
  ('Display Fairy Rise', 'Display', 23699, 'https://tcgplayer-cdn.tcgplayer.com/product/576942_400w.jpg'),
  ('Booster Thunderclap Spark', 'Booster', 23698, 'https://tcgplayer-cdn.tcgplayer.com/product/576932_400w.jpg'),
  ('Display Thunderclap Spark', 'Display', 23698, 'https://tcgplayer-cdn.tcgplayer.com/product/576940_400w.jpg'),
  ('Zeraora Special Jumbo Card Pack', 'Booster', 23698, 'https://tcgplayer-cdn.tcgplayer.com/product/733562_400w.jpg'),
  ('Booster Sky-Splitting Charisma', 'Booster', 23686, 'https://tcgplayer-cdn.tcgplayer.com/product/576907_400w.jpg'),
  ('Display Sky-Splitting Charisma', 'Display', 23686, 'https://tcgplayer-cdn.tcgplayer.com/product/576908_400w.jpg'),
  ('Booster Champion Road', 'Booster', 23697, 'https://tcgplayer-cdn.tcgplayer.com/product/576930_400w.jpg'),
  ('Display Champion Road', 'Display', 23697, 'https://tcgplayer-cdn.tcgplayer.com/product/576931_400w.jpg'),
  ('Booster Dragon Storm', 'Booster', 23696, 'https://tcgplayer-cdn.tcgplayer.com/product/576928_400w.jpg'),
  ('Display Dragon Storm', 'Display', 23696, 'https://tcgplayer-cdn.tcgplayer.com/product/576929_400w.jpg'),
  ('Booster Forbidden Light', 'Booster', 23685, 'https://tcgplayer-cdn.tcgplayer.com/product/576905_400w.jpg'),
  ('Display Forbidden Light', 'Display', 23685, 'https://tcgplayer-cdn.tcgplayer.com/product/576906_400w.jpg'),
  ('Booster Ultra Force', 'Booster', 23695, 'https://tcgplayer-cdn.tcgplayer.com/product/576926_400w.jpg'),
  ('Display Ultra Force', 'Display', 23695, 'https://tcgplayer-cdn.tcgplayer.com/product/576927_400w.jpg'),
  ('Booster Ultra Moon', 'Booster', 23684, 'https://tcgplayer-cdn.tcgplayer.com/product/576903_400w.jpg'),
  ('Display Ultra Moon', 'Display', 23684, 'https://tcgplayer-cdn.tcgplayer.com/product/576904_400w.jpg'),
  ('Booster Ultra Sun', 'Booster', 23683, 'https://tcgplayer-cdn.tcgplayer.com/product/576901_400w.jpg'),
  ('Display Ultra Sun', 'Display', 23683, 'https://tcgplayer-cdn.tcgplayer.com/product/576902_400w.jpg'),
  ('Booster GX Battle Boost', 'Booster', 23707, 'https://tcgplayer-cdn.tcgplayer.com/product/576958_400w.jpg'),
  ('Display GX Battle Boost', 'Display', 23707, 'https://tcgplayer-cdn.tcgplayer.com/product/576959_400w.jpg'),
  ('Booster Ultradimensional Beasts', 'Booster', 23682, 'https://tcgplayer-cdn.tcgplayer.com/product/576898_400w.jpg'),
  ('Display Ultradimensional Beasts', 'Display', 23682, 'https://tcgplayer-cdn.tcgplayer.com/product/576899_400w.jpg'),
  ('Booster Awakened Heroes', 'Booster', 23681, 'https://tcgplayer-cdn.tcgplayer.com/product/576868_400w.jpg'),
  ('Display Awakened Heroes', 'Display', 23681, 'https://tcgplayer-cdn.tcgplayer.com/product/576897_400w.jpg'),
  ('Booster Shining Legends', 'Booster', 23694, 'https://tcgplayer-cdn.tcgplayer.com/product/576924_400w.jpg'),
  ('Display Shining Legends', 'Display', 23694, 'https://tcgplayer-cdn.tcgplayer.com/product/576925_400w.jpg'),
  ('Booster To Have Seen the Battle Rainbow', 'Booster', 23679, 'https://tcgplayer-cdn.tcgplayer.com/product/576863_400w.jpg'),
  ('Display To Have Seen the Battle Rainbow', 'Display', 23679, 'https://tcgplayer-cdn.tcgplayer.com/product/576865_400w.jpg'),
  ('Booster Darkness that Consumes Light', 'Booster', 23680, 'https://tcgplayer-cdn.tcgplayer.com/product/576866_400w.jpg'),
  ('Display Darkness that Consumes Light', 'Display', 23680, 'https://tcgplayer-cdn.tcgplayer.com/product/576867_400w.jpg'),
  ('Booster Facing a New Trial', 'Booster', 23693, 'https://tcgplayer-cdn.tcgplayer.com/product/576922_400w.jpg'),
  ('Display Facing a New Trial', 'Display', 23693, 'https://tcgplayer-cdn.tcgplayer.com/product/576923_400w.jpg'),
  ('Booster Islands Await You', 'Booster', 23677, 'https://tcgplayer-cdn.tcgplayer.com/product/576858_400w.jpg'),
  ('Display Islands Await You', 'Display', 23677, 'https://tcgplayer-cdn.tcgplayer.com/product/576859_400w.jpg'),
  ('Booster Alolan Moonlight', 'Booster', 23678, 'https://tcgplayer-cdn.tcgplayer.com/product/576860_400w.jpg'),
  ('Display Alolan Moonlight', 'Display', 23678, 'https://tcgplayer-cdn.tcgplayer.com/product/576861_400w.jpg'),
  ('Booster Enhanced Expansion Pack Sun & Moon', 'Booster', 23880, 'https://tcgplayer-cdn.tcgplayer.com/product/576920_400w.jpg'),
  ('Display Enhanced Expansion Pack Sun & Moon', 'Display', 23880, 'https://tcgplayer-cdn.tcgplayer.com/product/576921_400w.jpg'),
  ('Booster Collection Moon', 'Booster', 23676, 'https://tcgplayer-cdn.tcgplayer.com/product/576856_400w.jpg'),
  ('Display Collection Moon', 'Display', 23676, 'https://tcgplayer-cdn.tcgplayer.com/product/576857_400w.jpg'),
  ('Booster Collection Sun', 'Booster', 23675, 'https://tcgplayer-cdn.tcgplayer.com/product/576854_400w.jpg'),
  ('Display Collection Sun', 'Display', 23675, 'https://tcgplayer-cdn.tcgplayer.com/product/576855_400w.jpg'),
  ('Pikachu''s New Friends Collection', 'Scellé', 23674, 'https://tcgplayer-cdn.tcgplayer.com/product/576965_400w.jpg'),
  ('Display Expansion Pack 20th Anniversary', 'Display', 23982, 'https://tcgplayer-cdn.tcgplayer.com/product/660024_400w.jpg'),
  ('Booster Expansion Pack 20th Anniversary', 'Booster', 23982, 'https://tcgplayer-cdn.tcgplayer.com/product/722950_400w.jpg'),
  ('Display Gaia Volcano', 'Display', 23921, null),
  ('Display Tidal Storm', 'Display', 23922, null),
  ('Display Shiny Collection', 'Display', 23911, 'https://tcgplayer-cdn.tcgplayer.com/product/708871_400w.jpg'),
  ('Booster Shiny Collection', 'Booster', 23911, 'https://tcgplayer-cdn.tcgplayer.com/product/708872_400w.jpg'),
  ('Arceus V.X Deck: Grass & Fire', 'Scellé', 24054, 'https://tcgplayer-cdn.tcgplayer.com/product/680236_400w.jpg'),
  ('Arceus V.X Deck: Lightning & Psychic', 'Scellé', 24055, 'https://tcgplayer-cdn.tcgplayer.com/product/680474_400w.jpg'),
  ('Ocean''s Kyogre ex Constructed Starter Deck', 'Scellé', 24083, 'https://tcgplayer-cdn.tcgplayer.com/product/680965_400w.jpg'),
  ('Mirage''s Mew Constructed Starter Deck', 'Scellé', 24102, 'https://tcgplayer-cdn.tcgplayer.com/product/643602_400w.jpg'),
  ('Fire Quick Construction Pack', 'Scellé', 24108, 'https://tcgplayer-cdn.tcgplayer.com/product/680968_400w.jpg'),
  ('Magma Deck Kit', 'Scellé', 24123, 'https://tcgplayer-cdn.tcgplayer.com/product/683010_400w.jpg'),
  ('Flygon Constructed Starter Deck', 'Scellé', 24125, 'https://tcgplayer-cdn.tcgplayer.com/product/680966_400w.jpg'),
  ('Salamence Constructed Starter Deck', 'Scellé', 24126, null),
  ('E-Card 1st Edition Starter Deck', 'Scellé', 24167, 'https://tcgplayer-cdn.tcgplayer.com/product/666516_400w.jpg'),
  ('Pokémon-e Starter Deck', 'Scellé', 24167, 'https://tcgplayer-cdn.tcgplayer.com/product/732662_400w.jpg'),
  ('Neo Premium File 2', 'Scellé', 24017, 'https://tcgplayer-cdn.tcgplayer.com/product/721778_400w.jpg'),
  ('Neo Premium File 1', 'Scellé', 24013, 'https://tcgplayer-cdn.tcgplayer.com/product/703888_400w.jpg'),
  ('Tropical Island Jungle Box Set', 'Scellé', 24019, 'https://tcgplayer-cdn.tcgplayer.com/product/701538_400w.jpg'),
  ('Tropical Island Beach Box Set', 'Scellé', 24019, 'https://tcgplayer-cdn.tcgplayer.com/product/701539_400w.jpg'),
  ('Rainbow Island Sky Box Set', 'Scellé', 24019, 'https://tcgplayer-cdn.tcgplayer.com/product/701543_400w.jpg'),
  ('Rainbow Island Riverside Box Set', 'Scellé', 24019, 'https://tcgplayer-cdn.tcgplayer.com/product/701544_400w.jpg'),
  ('Rainbow Island Fields of Flowers Box Set', 'Scellé', 24019, 'https://tcgplayer-cdn.tcgplayer.com/product/701545_400w.jpg'),
  ('Tropical Island Sea Box Set', 'Scellé', 24019, 'https://tcgplayer-cdn.tcgplayer.com/product/701546_400w.jpg'),
  ('Booster Pokémon Jungle', 'Booster', 23722, 'https://tcgplayer-cdn.tcgplayer.com/product/677751_400w.jpg'),
  ('Starter Deck 1996', 'Scellé', 23721, 'https://tcgplayer-cdn.tcgplayer.com/product/648615_400w.jpg'),
  ('Limited Collection Master Battle Set', 'Scellé', 24489, 'https://tcgplayer-cdn.tcgplayer.com/product/657209_400w.jpg')
) as v(nom, type_item, groupe, image_url)
join public.type_item t on t.libelle = v.type_item
join public.serie s on s.tcgplayer_group_id = v.groupe and s.japonaise;

commit;

-- Numéros des extensions françaises chez Valo.Data (une extension absente n'a pas de prix français).
update public.serie s set valo_id = v.id
from (values
  ('Règne Delta', 11988), ('30ᵉ Anniversaire', 11964), ('Nuit Noire', 11688), ('Chaos Ascendant', 11665),
  ('Équilibre Parfait', 456), ('Héros Transcendants', 105), ('Flammes Fantasmagoriques', 548), ('Méga-Évolution', 391),
  ('Flamme Blanche', 389), ('Foudre Noire', 388), ('Rivalités Destinées', 387), ('Aventures Ensemble', 386),
  ('Évolutions Prismatiques', 332), ('Étincelles Déferlantes', 366), ('Couronne Stellaire', 364), ('Fable Nébuleuse', 363),
  ('Mascarade Crépusculaire', 362), ('Forces Temporelles', 361), ('Destinées de Paldea', 360), ('Faille Paradoxe', 359),
  ('Flammes Obsidiennes', 357), ('Évolutions à Paldea', 356), ('Écarlate et Violet', 355), ('Énergies Écarlate et Violet', 517),
  ('Zénith Suprême', 354), ('Tempête Argentée', 353), ('Origine Perdue', 352), ('Pokémon GO', 351),
  ('Astres Radieux', 350), ('Stars Étincelantes', 349), ('Poing de Fusion', 348), ('Célébrations', 500),
  ('Évolution Céleste', 339), ('Règne de Glace', 338), ('Styles de Combat', 337), ('Destinées Radieuses', 336),
  ('Voltage Éclatant', 335), ('La Voie du Maître', 458), ('Ténèbres Embrasées', 457), ('Clash des Rebelles', 329),
  ('Épée et Bouclier', 328), ('Destinées Occultes', 516), ('Éclipse Cosmique', 327), ('Harmonie des Esprits', 325),
  ('Alliance Infaillible', 324), ('Détective Pikachu', 323), ('Duo de Choc', 322), ('Tonnerre Perdu', 321),
  ('Majesté des Dragons', 320), ('Tempête Céleste', 319), ('Lumière Interdite', 318), ('Ultra-Prisme', 317),
  ('Invasion Carmin', 316), ('Légendes Brillantes', 423), ('Ombres Ardentes', 315), ('Gardiens Ascendants', 314),
  ('Soleil et Lune', 313), ('Évolutions', 312), ('Offensive Vapeur', 206), ('Impact des Destins', 204),
  ('Générations', 311), ('Rupture TURBO', 302), ('Impulsion TURBO', 422), ('Origines Antiques', 421),
  ('Ciel Rugissant', 420), ('Double Danger', 300), ('Primo-Choc', 299), ('Vigueur Spectrale', 298),
  ('Poings Furieux', 295), ('Étincelles', 294), ('XY', 289), ('Bienvenue à Kalos', 288),
  ('Explosion Plasma', 287), ('Glaciation Plasma', 286), ('Tempête Plasma', 285), ('Frontières Franchies', 284),
  ('Coffre des Dragons', 301), ('Dragons Exaltés', 283), ('Explorateurs Obscurs', 282), ('Destinées Futures', 280),
  ('Nobles Victoires', 278), ('Pouvoirs Émergents', 277), ('Noir & Blanc', 385), ('L''Appel des Légendes', 502),
  ('Indomptable', 381), ('Déchaînement', 275), ('HeartGold SoulSilver', 274), ('Rivaux Émergeants', 273),
  ('Vainqueurs Suprêmes', 276), ('Platine', 272), ('Tempête', 347), ('Éveil des Légendes', 271),
  ('Aube Majestueuse', 270), ('Merveilles Secrètes', 268), ('Trésors Mystérieux', 267), ('Diamant & Perle', 265),
  ('Aquapolis', 263), ('Expédition', 255), ('Neo Destiny', 254), ('Neo Revelation', 253),
  ('Neo Discovery', 252), ('Neo Genesis', 553), ('Team Rocket', 251), ('Fossile', 250),
  ('Jungle', 249), ('Set de base', 248), ('Promos Méga-Évolution', 539), ('Pokémon 151', 358),
  ('Promos Écarlate et Violet', 214), ('Promos Épée et Bouclier', 334), ('2026 Promo McDonald''s', 13993), ('2021 Promo McDonald''s', 542),
  ('Kit du Dresseur SL (Raichu d''Alola)', 550), ('Kit du Dresseur SL (Lougarox)', 549), ('Promos Soleil et Lune', 216), ('Kit du Dresseur XY (Suicune)', 203),
  ('Kit du Dresseur XY (Pikachu Catcheur)', 202), ('Kit du Dresseur XY (Latios)', 245), ('Kit du Dresseur XY (Latias)', 123), ('Kit du Dresseur XY (Grodoudou)', 297),
  ('Kit du Dresseur XY (Scalproie)', 296), ('Kit du Dresseur XY (Bruyverne)', 291), ('Kit du Dresseur XY (Nymphali)', 290), ('Promos X&Y', 48),
  ('Kit du Dresseur NB (Excadrill)', 384), ('Kit du Dresseur NB (Zoroark)', 383), ('Promos Noir et Blanc', 46), ('Triomphe', 382),
  ('Duels au Sommet', 269), ('Promos Diamant et Perle', 47), ('Gardiens du Pouvoir', 264), ('Île des Dragons', 346),
  ('Gardiens de Cristal', 345), ('Fantômes Holon', 344), ('Créateurs de Légendes', 343), ('Espèces Delta', 342),
  ('Forces Cachées', 341), ('Émeraude', 340), ('Deoxys', 262), ('Rouge Feu & Vert Feuille', 261),
  ('Légendes Oubliées', 260), ('Team Magma vs Team Aqua', 259), ('Dragon', 258), ('Tempête de Sable', 257),
  ('Rubis & Saphir', 256), ('Promos Wizards', 551)
) as v(nom, id)
where s.nom = v.nom and not s.japonaise;
