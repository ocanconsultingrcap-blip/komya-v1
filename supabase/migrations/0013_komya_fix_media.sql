-- 0013 : correctifs médias — colonnes fichiers des ressources, bucket prestataire, expiration auto
-- Idempotent : peut être exécuté plusieurs fois.

-- Colonnes fichiers attendues par l'espace prestataire
alter table public.resources add column if not exists file_type text;
alter table public.resources add column if not exists file_size bigint;
alter table public.resources add column if not exists by_member boolean not null default false;

-- Bucket des fichiers prestataires (lecture réservée aux membres connectés)
insert into storage.buckets(id, name, public) values('resource-files', 'resource-files', false)
on conflict (id) do update set public = false;
drop policy if exists komya_resfiles_read on storage.objects;
create policy komya_resfiles_read on storage.objects for select to authenticated using(bucket_id = 'resource-files');
drop policy if exists komya_resfiles_write on storage.objects;
create policy komya_resfiles_write on storage.objects for insert to authenticated with check(bucket_id = 'resource-files');
drop policy if exists komya_resfiles_update on storage.objects;
create policy komya_resfiles_update on storage.objects for update to authenticated using(bucket_id = 'resource-files') with check(bucket_id = 'resource-files');
drop policy if exists komya_resfiles_delete on storage.objects;
create policy komya_resfiles_delete on storage.objects for delete to authenticated using(bucket_id = 'resource-files');

-- Rappels : clôturer les défis dont la durée est passée
update public.challenges
set ends_at = created_at + make_interval(days => duration_days)
where kind = 'campagne' and ends_at is null and duration_days is not null;

update public.challenges set status = 'closed'
where status = 'published' and ends_at is not null and ends_at < now();

-- Rendre visibles les ressources existantes
update public.resources set published = true where published is distinct from true;
