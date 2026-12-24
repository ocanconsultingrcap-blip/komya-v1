-- 0031 : fournir les clés VAPID au dispatcher via Vault uniquement après
-- vérification du secret partagé. Les clés privées ne sont jamais exposées
-- au navigateur ni à une fonction publique sans authentification.
create or replace function public.komya_get_push_vapid_config(p_secret text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_expected text;
  v_public text;
  v_private text;
  v_subject text;
begin
  select decrypted_secret into v_expected
  from vault.decrypted_secrets
  where name = 'komya_push_dispatch_secret'
  limit 1;

  if coalesce(v_expected, '') = '' or p_secret is distinct from v_expected then
    raise exception 'Unauthorized VAPID configuration lookup' using errcode = '42501';
  end if;

  select decrypted_secret into v_public
  from vault.decrypted_secrets
  where name = 'komya_vapid_public_key'
  limit 1;

  select decrypted_secret into v_private
  from vault.decrypted_secrets
  where name = 'komya_vapid_private_key'
  limit 1;

  select decrypted_secret into v_subject
  from vault.decrypted_secrets
  where name = 'komya_vapid_subject'
  limit 1;

  if coalesce(v_public, '') = '' or coalesce(v_private, '') = '' then
    raise exception 'VAPID key material is not configured' using errcode = '55000';
  end if;

  return jsonb_build_object(
    'public_key', v_public,
    'private_key', v_private,
    'subject', coalesce(v_subject, 'https://komya.netlify.app')
  );
end;
$$;

revoke all on function public.komya_get_push_vapid_config(text) from public;
grant execute on function public.komya_get_push_vapid_config(text) to anon, authenticated;
