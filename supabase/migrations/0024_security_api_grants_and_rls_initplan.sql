-- 0024 : réduire les privilèges API non nécessaires et optimiser les politiques RLS.
-- Aucun changement de données applicatives ni de logique métier.

alter function public.komya_delete_network(uuid) set search_path = '';
revoke execute on function public.komya_delete_network(uuid) from public, anon;
grant execute on function public.komya_delete_network(uuid) to authenticated;

alter function public.komya_toggle_pin(uuid) set search_path = '';
revoke execute on function public.komya_toggle_pin(uuid) from public, anon;
grant execute on function public.komya_toggle_pin(uuid) to authenticated;

-- La fonction de comptage n'est appelée par aucun composant anonyme.
alter function public.komya_increment_post_view(uuid) set search_path = '';
revoke execute on function public.komya_increment_post_view(uuid) from public, anon;
grant execute on function public.komya_increment_post_view(uuid) to authenticated;

-- Optimiser les 67 politiques qui réévaluaient auth.uid() à chaque ligne.
do $$
declare
  p record;
  v_qual text;
  v_check text;
  v_sql text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (
        coalesce(qual, '') ~* 'auth\.uid\(\)'
        or coalesce(with_check, '') ~* 'auth\.uid\(\)'
      )
  loop
    v_qual := p.qual;
    v_check := p.with_check;
    if v_qual is not null then
      v_qual := regexp_replace(v_qual, 'auth\.uid\(\)', '(select auth.uid())', 'gi');
    end if;
    if v_check is not null then
      v_check := regexp_replace(v_check, 'auth\.uid\(\)', '(select auth.uid())', 'gi');
    end if;
    if v_qual is not null and v_check is not null then
      v_sql := format('alter policy %I on %I.%I using (%s) with check (%s)', p.policyname, p.schemaname, p.tablename, v_qual, v_check);
    elsif v_qual is not null then
      v_sql := format('alter policy %I on %I.%I using (%s)', p.policyname, p.schemaname, p.tablename, v_qual);
    elsif v_check is not null then
      v_sql := format('alter policy %I on %I.%I with check (%s)', p.policyname, p.schemaname, p.tablename, v_check);
    else
      continue;
    end if;
    execute v_sql;
  end loop;
end;
$$;
