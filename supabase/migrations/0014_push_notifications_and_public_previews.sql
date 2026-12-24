-- 0014 : aperçus publics minimaux des ressources et notifications push PWA.
-- À appliquer explicitement à Supabase avant l'activation en production.

-- 1) Abonnements Web Push par utilisateur et par appareil.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists komya_push_subscriptions_user_idx
  on public.push_subscriptions(user_id);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, public;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select, delete on public.push_subscriptions to service_role;
grant select on public.notifications to service_role;

drop policy if exists komya_push_subscriptions_read on public.push_subscriptions;
create policy komya_push_subscriptions_read on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());

drop policy if exists komya_push_subscriptions_insert on public.push_subscriptions;
create policy komya_push_subscriptions_insert on public.push_subscriptions
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists komya_push_subscriptions_update on public.push_subscriptions;
create policy komya_push_subscriptions_update on public.push_subscriptions
  for update to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists komya_push_subscriptions_delete on public.push_subscriptions;
create policy komya_push_subscriptions_delete on public.push_subscriptions
  for delete to authenticated using (user_id = auth.uid());

-- 2) RPC publique strictement limitée aux métadonnées de ressources publiées.
-- Aucun body, fichier, lien privé, prix ou donnée de prestataire n'est exposé.
create or replace function public.komya_public_resource_preview(p_resource_id uuid)
returns table(title text, summary text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select r.title, r.summary
  from public.resources r
  where r.id = p_resource_id
    and r.published = true
    and r.suspended_at is null
    and (r.expires_at is null or r.expires_at > now())
  limit 1;
$$;

revoke all on function public.komya_public_resource_preview(uuid) from public;
grant execute on function public.komya_public_resource_preview(uuid) to anon, authenticated;

-- 3) Après chaque notification créée par les mécanismes existants, demander
-- l'envoi push de manière asynchrone via pg_net. Sans secrets Vault configurés,
-- le trigger ne fait rien : les notifications internes continuent normalement.
create or replace function public.komya_dispatch_push_after_notification()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url
  from vault.decrypted_secrets
  where name = 'komya_push_dispatch_url'
  limit 1;

  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where name = 'komya_push_dispatch_secret'
  limit 1;

  if coalesce(v_url, '') = '' or coalesce(v_secret, '') = '' then
    return new;
  end if;

  perform net.http_post(
    v_url,
    jsonb_build_object('notification_id', new.id),
    '{}'::jsonb,
    jsonb_build_object(
      'Content-Type', 'application/json',
      'x-komya-push-secret', v_secret
    ),
    5000
  );
  return new;
exception when others then
  raise warning 'KOMYA push dispatch request failed: %', SQLERRM;
  return new;
end;
$$;

revoke all on function public.komya_dispatch_push_after_notification() from public;
drop trigger if exists komya_notification_push on public.notifications;
create trigger komya_notification_push
  after insert on public.notifications
  for each row execute function public.komya_dispatch_push_after_notification();
