-- 0017 : une notification de commentaire cible le commentaire, pas seulement la publication.
create or replace function public.komya_comment_notify()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.komya_notify(
    p.author_id,
    new.author_id,
    'comment',
    'comment',
    new.id,
    'Nouveau commentaire sur votre publication'
  )
  from public.posts p
  where p.id = new.post_id;
  return new;
end;
$$;
