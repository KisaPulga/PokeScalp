-- =====================================================================
-- PokeScalp — ventes sans achat associé
--
-- Une vente peut désormais être liée à des achats pour tout ou partie de sa
-- quantité, ou pas du tout (articles achetés avant l'app, cadeaux...).
-- Seule règle conservée : on ne lie jamais plus d'articles que la quantité vendue.
--
-- La partie non liée d'une vente n'a pas de coût d'achat connu : elle ne touche
-- pas au stock et n'entre pas dans le bénéfice ni le ROI (voir le dashboard).
--
-- À exécuter une fois dans Supabase > SQL Editor, après 20261205090000_schema_v2.sql.
-- =====================================================================
begin;

create or replace function public.verifier_quantite_vente()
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

commit;
