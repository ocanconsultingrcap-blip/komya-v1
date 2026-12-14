-- 0011 : clôturer automatiquement les défis à durée limitée expirés
update public.challenges
set status = 'closed'
where status = 'published'
  and ends_at is not null
  and ends_at < now();

-- Les défis sans date de fin restent ouverts.
