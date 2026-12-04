-- 0008 : statuts éphémères (24 h, 5 actifs maximum par membre) — table conservée, interface retirée en v1.3
create table if not exists public.statuses(
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check(char_length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
alter table public.statuses enable row level security;

drop policy if exists komya_statuses_read on public.statuses;
create policy komya_statuses_read on public.statuses for select to authenticated using(expires_at > now());

drop policy if exists komya_statuses_insert on public.statuses;
create policy komya_statuses_insert on public.statuses for insert to authenticated with check(
  author_id = auth.uid()
  and expires_at > now()
  and (select count(*) from public.statuses s where s.author_id = auth.uid() and s.expires_at > now()) < 5
);

drop policy if exists komya_statuses_delete on public.statuses;
create policy komya_statuses_delete on public.statuses for delete to authenticated using(author_id = auth.uid());

create index if not exists komya_statuses_expires_idx on public.statuses(expires_at);
