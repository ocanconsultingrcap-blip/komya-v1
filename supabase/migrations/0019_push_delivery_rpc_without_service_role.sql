-- 0019 : accès serveur minimal aux abonnements push sans clé Service Role dans Netlify.
-- Les RPC sont protégées par le secret conservé dans Supabase Vault et transmis
-- uniquement entre le trigger DB et la fonction Netlify via HTTPS.
create or replace function public.komya_get_push_delivery(
  p_notification_id uuid,
  p_secret text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_expected text;
  v_notification public.notifications%rowtype;
  v_post_id uuid;
  v_subscriptions jsonb;
begin
  select decrypted_secret into v_expected
  from vault.decrypted_secrets
  where name = 'komya_push_dispatch_secret'
  limit 1;

  if coalesce(v_expected, '') = '' or p_secret is distinct from v_expected then
    raise exception 'Unauthorized push delivery lookup' using errcode = '42501';
  end if;

  select * into v_notification
  from public.notifications
  where id = p_notification_id;

  if not found then
    return null;
  end if;

  if v_notification.entity_type = 'comment' then
    select c.post_id into v_post_id
    from public.comments c
    where c.id = v_notification.entity_id;
  end if;

  select coalesce(
    jsonb_agg(jsonb_build_object(
      'id', s.id,
      'endpoint', s.endpoint,
      'p256dh', s.p256dh,
      'auth', s.auth
    )),
    '[]'::jsonb
  )
  into v_subscriptions
  from public.push_subscriptions s
  where s.user_id = v_notification.user_id;

  return jsonb_build_object(
    'notification', jsonb_build_object(
      'id', v_notification.id,
      'title', v_notification.title,
      'body', v_notification.body,
      'entity_type', v_notification.entity_type,
      'entity_id', v_notification.entity_id
    ),
    'subscriptions', v_subscriptions,
    'post_id', v_post_id
  );
end;
$$;

create or replace function public.komya_delete_expired_push_subscription(
  p_subscription_id uuid,
  p_secret text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_expected text;
  v_deleted boolean := false;
begin
  select decrypted_secret into v_expected
  from vault.decrypted_secrets
  where name = 'komya_push_dispatch_secret'
  limit 1;

  if coalesce(v_expected, '') = '' or p_secret is distinct from v_expected then
    raise exception 'Unauthorized push subscription cleanup' using errcode = '42501';
  end if;

  delete from public.push_subscriptions where id = p_subscription_id;
  v_deleted := found;
  return v_deleted;
end;
$$;

revoke all on function public.komya_get_push_delivery(uuid, text) from public;
revoke all on function public.komya_delete_expired_push_subscription(uuid, text) from public;
grant execute on function public.komya_get_push_delivery(uuid, text) to anon, authenticated;
grant execute on function public.komya_delete_expired_push_subscription(uuid, text) to anon, authenticated;
