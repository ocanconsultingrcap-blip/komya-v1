-- 0027 : retirer les anciennes politiques Storage trop permissives.
-- Les politiques permissives sont combinées en OR : les nouvelles politiques
-- owner/access/staff ne protégeaient donc pas les objets tant que ces anciennes
-- politiques existaient encore.

-- resource-files est privé : seul le propriétaire, un acheteur autorisé
-- (ressource gratuite/publiée ou accès enregistré) ou le staff peut lire.
-- L'ancienne migration 0013 autorisait tout utilisateur authentifié à lire,
-- écrire, mettre à jour ou supprimer n'importe quel fichier du bucket.
drop policy if exists komya_resfiles_read on storage.objects;
drop policy if exists komya_resfiles_write on storage.objects;
drop policy if exists komya_resfiles_update on storage.objects;
drop policy if exists komya_resfiles_delete on storage.objects;

-- Le bucket post-media a déjà une politique d'insertion owner + komya_active().
-- Cette ancienne politique ne vérifiait que le dossier propriétaire et
-- permettait à un compte suspendu d'y déposer des médias.
drop policy if exists post_media_insert_authenticated on storage.objects;

-- Ces deux buckets privés ne sont pas utilisés par le code applicatif actuel
-- et ne contiennent aucun objet. Ne pas ouvrir leurs futurs objets à tous les
-- comptes authentifiés par défaut ; les politiques owner/staff de gestion sont
-- conservées et une règle de lecture métier devra être ajoutée si nécessaire.
drop policy if exists komya_offer-media_read on storage.objects;
drop policy if exists komya_resource-media_read on storage.objects;

-- Les politiques conservées :
-- resource-files : komya_resources_read_files, komya_resource_files_own_*,
--                  komya_resources_write_files (staff).
-- post-media : komya_post-media_read/write/update/delete.
-- offer-media/resource-media : politiques owner + staff pour écriture et gestion.
