-- 0028 : protéger les médias de publications privées et supprimées.
-- À appliquer dans la même fenêtre de mise en production que le code qui signe
-- les URLs côté client et côté Netlify. Ne pas appliquer avant ce déploiement.

-- Les buckets publics ignorent les politiques SELECT de storage.objects lors du
-- téléchargement direct. Les 32 objets actuels comprennent des médias de posts
-- supprimés et des objets non référencés ; la lecture publique par URL doit donc
-- cesser. Aucun fichier n'est supprimé.
update storage.buckets
set public = false
where id = 'post-media';

-- Vérifier la visibilité aussi bien pour le champ historique posts.image_path
-- que pour les pièces jointes modernes de post_attachments.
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

-- La politique komya_post-media_read existante continue d'appeler ce helper.
-- Les propriétaires gardent leurs fichiers orphelins ; les membres ne reçoivent
-- des URLs signées que pour des publications auxquelles ils ont accès.
