-- 0012 : infrastructure manquante (prestataires, avis, accès, pièces jointes, défis)
-- Idempotent : peut être exécuté plusieurs fois sans risque.

-- ===== 1) Profil prestataire =====
alter table public.profiles add column if not exists is_provider boolean not null default false;
alter table public.profiles add column if not exists expertise text;
alter table public.profiles add column if not exists experience_text text;
alter table public.profiles add column if not exists references_text text;
alter table public.profiles add column if not exists control_level int not null default 0;
alter table public.profiles add column if not exists control_note text;

-- ===== 2) Ressources : colonnes du catalogue prestataire =====
alter table public.resources add column if not exists kind text not null default 'guide';
alter table public.resources add column if not exists delivery_mode text not null default 'text';
alter table public.resources add column if not exists access_conditions text;
alter table public.resources add column if not exists duration text;
alter table public.resources add column if not exists sessions text;
alter table public.resources add column if not exists contact_mode text;
alter table public.resources add column if not exists link_url text;
alter table public.resources add column if not exists file_name text;
alter table public.resources add column if not exists suspended_at timestamptz;
alter table public.resources add column if not exists expires_at timestamptz;

-- Rendre à nouveau visibles les ressources existantes (Trakki, SikaBoss…)
update public.resources set published = true where published is distinct from true;

-- ===== 3) Avis et accès aux ressources =====
create table if not exists public.resource_reviews(
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  rating int not null check(rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique(resource_id, author_id)
);
create table if not exists public.resource_access(
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(resource_id, user_id)
);
create index if not exists komya_reviews_resource_idx on public.resource_reviews(resource_id, created_at desc);
create index if not exists komya_access_user_idx on public.resource_access(user_id);

-- ===== 4) Pièces jointes des publications (plusieurs images) =====
create table if not exists public.post_attachments(
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  file_path text not null,
  name text not null default '',
  type text not null default 'application/octet-stream',
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists komya_post_att_post_idx on public.post_attachments(post_id, position);

-- ===== 5) Sécurité (RLS) =====
alter table public.resources enable row level security;
drop policy if exists komya_resources_read on public.resources;
create policy komya_resources_read on public.resources for select to authenticated using(true);
drop policy if exists komya_resources_insert on public.resources;
create policy komya_resources_insert on public.resources for insert to authenticated with check(created_by = auth.uid());
drop policy if exists komya_resources_update on public.resources;
create policy komya_resources_update on public.resources for update to authenticated using(created_by = auth.uid() or public.komya_is_staff()) with check(created_by = auth.uid() or public.komya_is_staff());
drop policy if exists komya_resources_delete on public.resources;
create policy komya_resources_delete on public.resources for delete to authenticated using(created_by = auth.uid() or public.komya_is_staff());

alter table public.resource_reviews enable row level security;
drop policy if exists komya_reviews_read on public.resource_reviews;
create policy komya_reviews_read on public.resource_reviews for select to authenticated using(true);
drop policy if exists komya_reviews_insert on public.resource_reviews;
create policy komya_reviews_insert on public.resource_reviews for insert to authenticated with check(author_id = auth.uid());

alter table public.resource_access enable row level security;
drop policy if exists komya_access_read on public.resource_access;
create policy komya_access_read on public.resource_access for select to authenticated using(user_id = auth.uid() or public.komya_is_staff());
drop policy if exists komya_access_insert on public.resource_access;
create policy komya_access_insert on public.resource_access for insert to authenticated with check(user_id = auth.uid());

alter table public.post_attachments enable row level security;
drop policy if exists komya_att_read on public.post_attachments;
create policy komya_att_read on public.post_attachments for select to authenticated using(true);
drop policy if exists komya_att_insert on public.post_attachments;
create policy komya_att_insert on public.post_attachments for insert to authenticated with check(
  exists(select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())
);
drop policy if exists komya_att_delete on public.post_attachments;
create policy komya_att_delete on public.post_attachments for delete to authenticated using(
  exists(select 1 from public.posts p where p.id = post_id and (p.author_id = auth.uid() or public.komya_is_staff()))
);

alter table public.resource_favorites enable row level security;
drop policy if exists komya_fav_read on public.resource_favorites;
create policy komya_fav_read on public.resource_favorites for select to authenticated using(user_id = auth.uid());
drop policy if exists komya_fav_insert on public.resource_favorites;
create policy komya_fav_insert on public.resource_favorites for insert to authenticated with check(user_id = auth.uid());
drop policy if exists komya_fav_delete on public.resource_favorites;
create policy komya_fav_delete on public.resource_favorites for delete to authenticated using(user_id = auth.uid());

-- ===== 6) Bucket de stockage des images de publications =====
insert into storage.buckets(id, name, public) values('post-media', 'post-media', true)
on conflict (id) do update set public = true;
drop policy if exists komya_postmedia_read on storage.objects;
create policy komya_postmedia_read on storage.objects for select using(bucket_id = 'post-media');
drop policy if exists komya_postmedia_write on storage.objects;
create policy komya_postmedia_write on storage.objects for insert to authenticated with check(bucket_id = 'post-media');
drop policy if exists komya_postmedia_update on storage.objects;
create policy komya_postmedia_update on storage.objects for update to authenticated using(bucket_id = 'post-media') with check(bucket_id = 'post-media');
drop policy if exists komya_postmedia_delete on storage.objects;
create policy komya_postmedia_delete on storage.objects for delete to authenticated using(bucket_id = 'post-media');

-- ===== 7) Fonctions serveur =====
create or replace function public.komya_resource_stats(rids uuid[])
returns table(resource_id uuid, avg_rating numeric, review_count bigint, access_count bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  select r.id,
    (select coalesce(round(avg(rv.rating)::numeric, 1), 0) from public.resource_reviews rv where rv.resource_id = r.id),
    (select count(*) from public.resource_reviews rv where rv.resource_id = r.id),
    (select count(*) from public.resource_access ra where ra.resource_id = r.id)
  from unnest(rids) as r(id)
$$;

create or replace function public.komya_provider_dashboard()
returns json language sql stable security definer set search_path = public, pg_temp as $$
  select json_build_object(
    'resources_published', (select count(*) from public.resources where created_by = auth.uid() and published and suspended_at is null),
    'resources_suspended', (select count(*) from public.resources where created_by = auth.uid() and (suspended_at is not null or not published)),
    'free_accesses', (select count(*) from public.resource_access ra join public.resources r on r.id = ra.resource_id where r.created_by = auth.uid()),
    'avg_rating', (select coalesce(round(avg(rv.rating)::numeric, 1), 0) from public.resource_reviews rv join public.resources r on r.id = rv.resource_id where r.created_by = auth.uid()),
    'review_count', (select count(*) from public.resource_reviews rv join public.resources r on r.id = rv.resource_id where r.created_by = auth.uid())
  )
$$;

create or replace function public.komya_review_eligibility(rid uuid)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_owner uuid;
begin
  if v_uid is null then return json_build_object('allowed', false, 'reason', 'Connexion requise'); end if;
  select created_by into v_owner from public.resources where id = rid;
  if v_owner = v_uid then return json_build_object('allowed', false, 'reason', 'Tu ne peux pas évaluer ta propre ressource.'); end if;
  if not exists(select 1 from public.resource_access where resource_id = rid and user_id = v_uid)
     and not exists(select 1 from public.resource_reviews where resource_id = rid and author_id = v_uid) then
    return json_build_object('allowed', false, 'reason', 'Ajoute la ressource à tes accès avant de la noter.');
  end if;
  return json_build_object('allowed', true);
end $$;

create or replace function public.komya_resource_content(rid uuid)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); r public.resources%rowtype;
begin
  select * into r from public.resources where id = rid;
  if not found then return null; end if;
  if not r.published or r.suspended_at is not null then
    if r.created_by is distinct from v_uid and not public.komya_is_staff() then return null; end if;
  end if;
  if r.created_by <> v_uid and not public.komya_is_staff()
     and not exists(select 1 from public.resource_access where resource_id = rid and user_id = v_uid) then
    return null;
  end if;
  return json_build_object('body', r.body, 'file_path', r.file_path, 'link_url', r.link_url, 'file_name', r.file_name);
end $$;

create or replace function public.komya_get_free_resource(rid uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  insert into public.resource_access(resource_id, user_id) values(rid, auth.uid())
  on conflict (resource_id, user_id) do nothing;
end $$;

create or replace function public.komya_report_view_for_provider(rid uuid)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); rec record;
begin
  if v_uid is null then return null; end if;
  select * into rec from public.reports
  where target_type = 'resource' and target_id = rid
  order by created_at desc limit 1;
  if not found then return null; end if;
  if not exists(select 1 from public.resources where id = rid and created_by = v_uid) and not public.komya_is_staff() then return null; end if;
  return json_build_object('id', rec.id, 'reason', rec.reason, 'details', rec.details, 'evidence_url', null, 'status', rec.status, 'provider_response', rec.provider_response);
end $$;

create or replace function public.komya_report_respond(rid uuid, txt text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if not exists(select 1 from public.resources where id = rid and created_by = auth.uid()) then
    raise exception 'Seul le prestataire concerné peut répondre';
  end if;
  update public.reports set provider_response = txt
  where target_type = 'resource' and target_id = rid;
end $$;

alter table public.reports add column if not exists provider_response text;

create or replace function public.komya_member_stats(uid uuid)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_score int; v_badges text[];
begin
  select
    (select count(*) from public.posts where author_id = uid and deleted_at is null) * 10
    + (select count(*) from public.comments where author_id = uid and deleted_at is null) * 5
    + (select count(*) from public.reactions where user_id = uid) * 2
    + (select count(*) from public.challenge_participants where user_id = uid and status = 'completed') * 20
  into v_score;
  v_badges := array(
    select b.label from (values
      (0, 'Débutant'), (50, 'Apprenti'), (100, 'Confirmé'), (200, 'Expert'), (500, 'Maître')
    ) as b(min, label) where v_score >= b.min
  );
  return json_build_object(
    'score', v_score,
    'level', (select b.label from (values (0,'Débutant'),(50,'Apprenti'),(100,'Confirmé'),(200,'Expert'),(500,'Maître')) as b(min,label) where v_score >= b.min order by b.min desc limit 1),
    'next_level_at', (select min(b.min) from (values (0),(50),(100),(200),(500)) as b(min) where b.min > v_score),
    'streak', 0,
    'badges', to_jsonb(v_badges),
    'trust', '[]'::jsonb
  );
end $$;

create or replace function public.komya_provider_summary(pid uuid)
returns json language sql stable security definer set search_path = public, pg_temp as $$
  select json_build_object(
    'resources', (select count(*) from public.resources where created_by = pid and published),
    'avg_rating', (select coalesce(round(avg(rv.rating)::numeric, 1), 0) from public.resource_reviews rv join public.resources r on r.id = rv.resource_id where r.created_by = pid),
    'review_count', (select count(*) from public.resource_reviews rv join public.resources r on r.id = rv.resource_id where r.created_by = pid)
  )
$$;

create or replace function public.komya_start_conversation(other uuid, ctx text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_cid uuid;
begin
  if v_uid is null then raise exception 'Connexion requise'; end if;
  if other = v_uid then raise exception 'Tu ne peux pas discuter avec toi-même'; end if;
  select c.conversation_id into v_cid
  from public.conversation_members c
  join public.conversation_members o on o.conversation_id = c.conversation_id and o.user_id = other
  join public.conversations cc on cc.id = c.conversation_id
  where c.user_id = v_uid and cc.created_by = v_uid
  limit 1;
  if v_cid is null then
    insert into public.conversations(created_by) values(v_uid) returning id into v_cid;
    insert into public.conversation_members(conversation_id, user_id) values(v_cid, v_uid), (v_cid, other);
    if coalesce(ctx, '') <> '' then
      insert into public.messages(conversation_id, sender_id, body)
      values(v_cid, v_uid, 'Bonjour ! ' || ctx);
    end if;
  end if;
end $$;

-- ===== 8) Défis : appliquer leur durée et clôturer les expirés =====
update public.challenges
set ends_at = created_at + make_interval(days => duration_days)
where kind = 'campagne' and ends_at is null and duration_days is not null;

update public.challenges set status = 'closed'
where status = 'published' and ends_at is not null and ends_at < now();
