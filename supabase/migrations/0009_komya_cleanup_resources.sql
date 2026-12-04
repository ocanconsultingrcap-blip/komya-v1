-- 0009 : nettoyage du catalogue — ne garder que Trakki et SikaBoss
do $$ begin
  delete from public.resource_reviews where resource_id in (
    select id from public.resources where lower(title) not like '%trakki%' and lower(title) not like '%sikaboss%');
exception when undefined_table then null; end $$;
do $$ begin
  delete from public.resource_access where resource_id in (
    select id from public.resources where lower(title) not like '%trakki%' and lower(title) not like '%sikaboss%');
exception when undefined_table then null; end $$;
do $$ begin
  delete from public.resources where lower(title) not like '%trakki%' and lower(title) not like '%sikaboss%';
end $$;
