-- 0010 : Directs KOMYA (salons en temps réel, sans vidéo — adapté aux connexions faibles)
create table if not exists public.lives(
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check(char_length(title) between 3 and 120),
  description text not null default '',
  status text not null default 'live' check(status in ('live','ended')),
  created_at timestamptz not null default now(),
  ended_at timestamptz
);
create table if not exists public.live_messages(
  id uuid primary key default gen_random_uuid(),
  live_id uuid not null references public.lives(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check(char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
alter table public.lives enable row level security;
alter table public.live_messages enable row level security;

drop policy if exists komya_lives_read on public.lives;
create policy komya_lives_read on public.lives for select to authenticated using(true);
drop policy if exists komya_lives_insert on public.lives;
create policy komya_lives_insert on public.lives for insert to authenticated with check(host_id = auth.uid());
drop policy if exists komya_lives_update on public.lives;
create policy komya_lives_update on public.lives for update to authenticated using(host_id = auth.uid()) with check(host_id = auth.uid());
drop policy if exists komya_lives_delete on public.lives;
create policy komya_lives_delete on public.lives for delete to authenticated using(host_id = auth.uid() or public.komya_is_staff());

drop policy if exists komya_live_messages_read on public.live_messages;
create policy komya_live_messages_read on public.live_messages for select to authenticated using(true);
drop policy if exists komya_live_messages_insert on public.live_messages;
create policy komya_live_messages_insert on public.live_messages for insert to authenticated with check(
  author_id = auth.uid() and exists(select 1 from public.lives l where l.id = live_id and l.status = 'live')
);

create index if not exists komya_live_messages_live_idx on public.live_messages(live_id, created_at);
create index if not exists komya_lives_status_idx on public.lives(status, created_at desc);

-- Temps réel : autoriser la diffusion des messages de direct
do $$ begin
  alter publication supabase_realtime add table public.live_messages;
exception when duplicate_object then null;
  when undefined_object then null;
end $$;
