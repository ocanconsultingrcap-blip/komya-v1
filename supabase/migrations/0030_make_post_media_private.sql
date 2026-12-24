-- 0030 : basculer les médias de publication vers un bucket privé.
-- À appliquer uniquement après le déploiement autorisé du client et des fonctions
-- Netlify utilisant createSignedUrl(). Aucun objet n'est supprimé ni déplacé.
update storage.buckets
set public = false
where id = 'post-media';
