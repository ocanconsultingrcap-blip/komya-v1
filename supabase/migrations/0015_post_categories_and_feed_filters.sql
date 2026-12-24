-- 0015 : catégories de publications demandées par le cahier de reprise.
alter table public.posts drop constraint if exists komya_posts_category;
alter table public.posts add constraint komya_posts_category check (
  category = any (array[
    'Questions et entraide',
    'Expériences entrepreneuriales',
    'Réussites et difficultés',
    'Opportunités',
    'Opportunités et partenariats',
    'Conseils et pratiques',
    'Présentation d’activité',
    'Annonce',
    'Interview'
  ]::text[])
);
