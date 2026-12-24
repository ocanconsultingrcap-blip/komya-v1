-- 0021 : les notifications de commentaire ouvrent le commentaire exact depuis Web Push.
-- Les anciennes notifications ont parfois stocké le post comme destination.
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
  v_comment_id uuid;
  v_comment_matches integer := 0;
  v_entity_type text;
  v_entity_id uuid;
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

  if not found then return null; end if;

  v_entity_type := v_notification.entity_type;
  v_entity_id := v_notification.entity_id;

  if v_notification.entity_type = 'comment' then
    select c.post_id into v_post_id
    from public.comments c
    where c.id = v_notification.entity_id;
  elsif v_notification.kind = 'comment'
    and v_notification.entity_type = 'post'
    and v_notification.actor_id is not null then
    -- Reproduit la résolution côté application : auteur identique et fenêtre
    -- courte autour de la création de la notification. On ne choisit jamais
    -- arbitrairement si plusieurs commentaires correspondent.
    select count(*), (array_agg(matches.id))[1]
      into v_comment_matches, v_comment_id
    from (
      select c.id
      from public.comments c
      where c.post_id = v_notification.entity_id
        and c.author_id = v_notification.actor_id
        and c.created_at >= v_notification.created_at - interval '2 minutes'
        and c.created_at <= v_notification.created_at + interval '2 minutes'
        and c.deleted_at is null
      order by c.created_at, c.id
      limit 2
    ) as matches;

    if v_comment_matches = 1 then
      v_post_id := v_notification.entity_id;
      v_entity_type := 'comment';
      v_entity_id := v_comment_id;
    end if;
  end if;

  select coalesce(
    jsonb_agg(jsonb_build_object(
      'id', s.id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth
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
      'entity_type', v_entity_type,
      'entity_id', v_entity_id
    ),
    'subscriptions', v_subscriptions,
    'post_id', v_post_id
  );
end;
$$;
