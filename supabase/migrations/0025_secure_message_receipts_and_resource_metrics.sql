-- 0025 : corriger deux contrôles d'accès métier et limiter le comptage des vues.

create or replace function public.komya_mark_read(cid uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Connexion requise' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = cid and cm.user_id = auth.uid()
  ) then
    raise exception 'Conversation introuvable ou accès refusé' using errcode = '42501';
  end if;
  update public.messages
  set read_at = now()
  where conversation_id = cid and sender_id <> auth.uid() and read_at is null;
end;
$$;

create or replace function public.komya_resource_stats(rids uuid[])
returns table(resource_id uuid, avg_rating numeric, review_count bigint, access_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.id,
    (select coalesce(round(avg(rv.rating)::numeric, 1), 0) from public.resource_reviews rv where rv.resource_id = r.id),
    (select count(*) from public.resource_reviews rv where rv.resource_id = r.id),
    (select count(*) from public.resource_access ra where ra.resource_id = r.id)
  from unnest(rids) as requested(id)
  join public.resources r on r.id = requested.id
  where r.created_by = auth.uid() or public.komya_is_staff();
$$;

create or replace function public.komya_increment_post_view(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.posts
  set views = coalesce(views, 0) + 1
  where id = p_id and public.komya_post_visible(p_id);
end;
$$;

revoke all on function public.komya_mark_read(uuid) from public, anon;
grant execute on function public.komya_mark_read(uuid) to authenticated;
revoke all on function public.komya_resource_stats(uuid[]) from public, anon;
grant execute on function public.komya_resource_stats(uuid[]) to authenticated;
revoke all on function public.komya_increment_post_view(uuid) from public, anon;
grant execute on function public.komya_increment_post_view(uuid) to authenticated;
