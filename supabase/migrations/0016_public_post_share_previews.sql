-- 0016 : aperçus sociaux sécurisés pour les publications et publications de réseaux.
-- La fonction n'expose que le texte déjà publié, la catégorie, le nom public de l'auteur,
-- le nom d'un réseau public et le chemin d'une image de publication.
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
      (not p_network_post and p.network_id is null)
      or
      (p_network_post and p.network_id is not null and n.visibility = 'public')
    )
  limit 1;
$$;

revoke all on function public.komya_public_post_preview(uuid, boolean) from public;
grant execute on function public.komya_public_post_preview(uuid, boolean) to anon, authenticated;
