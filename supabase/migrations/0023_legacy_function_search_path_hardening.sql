-- 0023 : fixer le search_path de deux fonctions SECURITY DEFINER historiques.
-- Toutes les relations et fonctions externes utilisées sont déjà qualifiées.
alter function public.komya_increment_post_view(uuid) set search_path = '';
alter function public.komya_mark_read(uuid) set search_path = '';
