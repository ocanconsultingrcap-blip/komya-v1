-- 0020 : limiter les aperçus et le sitemap aux contenus réellement publics.
-- La politique RLS anonyme existante n'autorise que les interviews hors réseau.
-- Les publications ordinaires et réseaux privés ne doivent jamais être exposés
-- par ces RPC SECURITY DEFINER.

create or replace function public.komya_public_post_preview(
  p_post_id uuid,
  p_network_post boolean default false
)
returns table(
  body text,
  category text,
  author_name text,
  network_name text,
  image_path text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p.body,
    p.category,
    pr.display_name,
    n.name,
    p.image_path
  from public.posts p
  join public.profiles pr on pr.id = p.author_id
  left join public.networks n on n.id = p.network_id
  where p.id = p_post_id
    and p.deleted_at is null
    and (
      (not p_network_post and p.network_id is null and p.category = 'Interview')
      or
      (p_network_post and p.network_id is not null and n.visibility = 'public')
    )
  limit 1;
$$;

revoke all on function public.komya_public_post_preview(uuid, boolean) from public;
grant execute on function public.komya_public_post_preview(uuid, boolean) to anon, authenticated;

create or replace function public.komya_public_sitemap()
returns table(path text, lastmod timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select '/resource/' || r.id::text, coalesce(r.updated_at, r.created_at)
  from public.resources r
  where r.published = true
    and r.suspended_at is null
    and (r.expires_at is null or r.expires_at > now())

  union all

  select
    case when p.network_id is null then '/post/' || p.id::text
         else '/network-post/' || p.id::text end,
    coalesce(p.updated_at, p.created_at)
  from public.posts p
  left join public.networks n on n.id = p.network_id
  where p.deleted_at is null
    and (
      (p.network_id is null and p.category = 'Interview')
      or
      (p.network_id is not null and n.visibility = 'public')
    )

  order by 2 desc
  limit 5000;
$$;

revoke all on function public.komya_public_sitemap() from public;
grant execute on function public.komya_public_sitemap() to anon, authenticated;
