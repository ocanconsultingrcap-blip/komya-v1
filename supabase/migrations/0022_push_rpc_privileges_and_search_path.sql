-- 0022 : durcissement des fonctions internes de notifications Push.
-- Le déclencheur est déjà créé : aucun rôle API ne doit appeler sa fonction directement.
alter function public.komya_dispatch_push_after_notification()
  set search_path = '';
revoke all on function public.komya_dispatch_push_after_notification()
  from anon, authenticated, public;

-- Les deux RPC restent appelables par Netlify via la clé anon et le secret Vault,
-- mais ne sont pas destinées aux sessions authentifiées de l'application.
alter function public.komya_get_push_delivery(uuid, text)
  set search_path = '';
revoke execute on function public.komya_get_push_delivery(uuid, text)
  from authenticated, public;
grant execute on function public.komya_get_push_delivery(uuid, text) to anon;

alter function public.komya_delete_expired_push_subscription(uuid, text)
  set search_path = '';
revoke execute on function public.komya_delete_expired_push_subscription(uuid, text)
  from authenticated, public;
grant execute on function public.komya_delete_expired_push_subscription(uuid, text) to anon;

-- Les fonctions d'aperçu sont volontairement exposées en lecture publique.
-- Elles ne référencent que des objets explicitement qualifiés.
alter function public.komya_public_resource_preview(uuid) set search_path = '';
alter function public.komya_public_post_preview(uuid, boolean) set search_path = '';
alter function public.komya_public_sitemap() set search_path = '';
