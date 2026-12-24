-- 0018 : sitemap public dynamique des contenus publiables.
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
    and (p.network_id is null or n.visibility = 'public')

  order by 2 desc
  limit 5000;
$$;

revoke all on function public.komya_public_sitemap() from public;
grant execute on function public.komya_public_sitemap() to anon, authenticated;
