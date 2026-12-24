-- 0029 : permettre à l'auteur d'ouvrir explicitement l'aperçu public
-- d'une publication ordinaire, sans exposer les autres publications.
-- À appliquer uniquement après validation de la branche et avant son déploiement.

alter table public.posts
  add column if not exists share_public boolean not null default false;

create index if not exists komya_posts_public_share_idx
  on public.posts (updated_at desc)
  where share_public = true and deleted_at is null and network_id is null;

create or replace function public.komya_set_post_share_public(
  p_post_id uuid,
  p_enabled boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_share_public boolean;
begin
  if auth.uid() is null then
    return false;
  end if;

  if p_enabled is null then
    select p.share_public into v_share_public
    from public.posts p
    where p.id = p_post_id
      and p.author_id = auth.uid()
      and p.network_id is null
      and p.deleted_at is null;
    return coalesce(v_share_public, false);
  end if;

  -- Un compte suspendu peut toujours consulter son réglage et désactiver un partage,
  -- mais ne peut pas rendre une publication publiquement accessible.
  if p_enabled and not public.komya_active() then
    return false;
  end if;

  update public.posts
  set share_public = p_enabled,
      updated_at = now()
  where id = p_post_id
    and author_id = auth.uid()
    and network_id is null
    and deleted_at is null;

  return found;
end;
$$;

revoke all on function public.komya_set_post_share_public(uuid, boolean) from public;
revoke execute on function public.komya_set_post_share_public(uuid, boolean) from anon;
grant execute on function public.komya_set_post_share_public(uuid, boolean) to authenticated;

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
set search_path = ''
as $$
  select
    case
      when p.category = 'Interview' or p_network_post then p.body
      when length(p.body) > 220 then left(p.body, 217) || '...'
      else p.body
    end,
    p.category,
    pr.display_name,
    n.name,
    coalesce(
      p.image_path,
      (
        select a.path
        from public.post_attachments a
        where a.post_id = p.id
          and a.path is not null
          and a.mime like 'image/%'
        order by a.position nulls last, a.created_at
        limit 1
      )
    )
  from public.posts p
  join public.profiles pr on pr.id = p.author_id
  left join public.networks n on n.id = p.network_id
  where p.id = p_post_id
    and p.deleted_at is null
    and (
      (
        not p_network_post
        and p.network_id is null
        and (p.category = 'Interview' or p.share_public = true)
      )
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
set search_path = ''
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
      (p.network_id is null and (p.category = 'Interview' or p.share_public = true))
      or
      (p.network_id is not null and n.visibility = 'public')
    )
  order by 2 desc
  limit 5000;
$$;

revoke all on function public.komya_public_sitemap() from public;
grant execute on function public.komya_public_sitemap() to anon, authenticated;
