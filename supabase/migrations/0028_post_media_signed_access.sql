-- 0028 : préparer les médias de publication à une lecture contrôlée.
-- Cette migration ne rend PAS le bucket privé. Elle reste compatible avec
-- l'application actuellement publiée, qui utilise encore des URLs publiques.
-- La migration 0030 fera le basculement après le déploiement du code signé.

create or replace function public.komya_can_read_post_media(objname text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.komya_is_staff()
    or (storage.foldername(objname))[1] = auth.uid()::text
    or exists (
      select 1
      from public.posts p
      where p.image_path = objname
        and p.deleted_at is null
        and (p.network_id is null or public.komya_network_visible(p.network_id))
    )
    or exists (
      select 1
      from public.post_attachments a
      join public.posts p on p.id = a.post_id
      where a.path = objname
        and p.deleted_at is null
        and (p.network_id is null or public.komya_network_visible(p.network_id))
    );
$$;

-- Les aperçus sociaux prennent aussi en compte la première image jointe.
-- La signature et les droits de la RPC existante sont conservés.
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
    p.body,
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
      (not p_network_post and p.network_id is null and p.category = 'Interview')
      or
      (p_network_post and p.network_id is not null and n.visibility = 'public')
    )
  limit 1;
$$;
