-- 0026 : supprimer les chevauchements RLS qui élargissaient certains droits.
-- Les politiques sont regroupées par action en conservant les conditions OR voulues.

drop policy if exists komya_announcements_staff on public.announcements;
create policy komya_announcements_staff_insert on public.announcements
  for insert to authenticated with check (public.komya_is_staff());
create policy komya_announcements_staff_update on public.announcements
  for update to authenticated using (public.komya_is_staff()) with check (public.komya_is_staff());
create policy komya_announcements_staff_delete on public.announcements
  for delete to authenticated using (public.komya_is_staff());

-- L'ancienne politique ALL autorisait aussi le destinataire à supprimer le blocage.
drop policy if exists komya_blocks_self on public.blocks;

drop policy if exists komya_actions_owner on public.challenge_actions;
drop policy if exists komya_actions_staff on public.challenge_actions;
drop policy if exists komya_actions_read on public.challenge_actions;
create policy komya_actions_read on public.challenge_actions
  for select to authenticated using (
    public.komya_is_staff()
    or exists (
      select 1 from public.challenges c
      where c.id = challenge_actions.challenge_id
        and (c.status = 'published' or (c.created_by = (select auth.uid()) and c.by_member))
    )
  );
create policy komya_actions_insert on public.challenge_actions
  for insert to authenticated with check (
    public.komya_is_staff()
    or exists (
      select 1 from public.challenges c
      where c.id = challenge_actions.challenge_id
        and c.created_by = (select auth.uid()) and c.by_member
    )
  );
create policy komya_actions_update on public.challenge_actions
  for update to authenticated
  using (
    public.komya_is_staff()
    or exists (
      select 1 from public.challenges c
      where c.id = challenge_actions.challenge_id
        and c.created_by = (select auth.uid()) and c.by_member
    )
  )
  with check (
    public.komya_is_staff()
    or exists (
      select 1 from public.challenges c
      where c.id = challenge_actions.challenge_id
        and c.created_by = (select auth.uid()) and c.by_member
    )
  );
create policy komya_actions_delete on public.challenge_actions
  for delete to authenticated using (
    public.komya_is_staff()
    or exists (
      select 1 from public.challenges c
      where c.id = challenge_actions.challenge_id
        and c.created_by = (select auth.uid()) and c.by_member
    )
  );

drop policy if exists komya_challenges_own_read on public.challenges;
drop policy if exists komya_challenges_own_update on public.challenges;
drop policy if exists komya_challenges_propose on public.challenges;
drop policy if exists komya_challenges_read on public.challenges;
drop policy if exists komya_challenges_staff on public.challenges;
create policy komya_challenges_read on public.challenges
  for select to authenticated using (
    created_by = (select auth.uid())
    or status = any (array['published','closed','postponed','cancelled']::text[])
    or public.komya_is_staff()
  );
create policy komya_challenges_insert on public.challenges
  for insert to authenticated with check (
    (
      created_by = (select auth.uid()) and by_member and status = 'published'
      and scheduled_start is null and scheduled_end is null and public.komya_active()
    )
    or public.komya_is_staff()
  );
create policy komya_challenges_update on public.challenges
  for update to authenticated
  using ((created_by = (select auth.uid()) and by_member) or public.komya_is_staff())
  with check (
    (
      created_by = (select auth.uid()) and by_member
      and status = any (array['published','archived']::text[])
      and scheduled_start is null and scheduled_end is null
    )
    or public.komya_is_staff()
  );
create policy komya_challenges_delete on public.challenges
  for delete to authenticated using (public.komya_is_staff());

-- Cette ancienne politique INSERT ignorait komya_active() et la visibilité du post.
drop policy if exists "Les utilisateurs peuvent commenter" on public.comments;

drop policy if exists komya_networks_insert on public.networks;
drop policy if exists komya_networks_manage on public.networks;
drop policy if exists komya_networks_read on public.networks;
create policy komya_networks_read on public.networks
  for select to authenticated using (
    visibility = 'public' or owner_id = (select auth.uid())
    or public.komya_is_network_member(id) or public.komya_is_staff()
  );
create policy komya_networks_insert on public.networks
  for insert to authenticated with check (
    (owner_id = (select auth.uid()) and public.komya_active())
    or public.komya_is_staff()
  );
create policy komya_networks_update on public.networks
  for update to authenticated
  using (owner_id = (select auth.uid()) or public.komya_is_staff())
  with check (owner_id = (select auth.uid()) or public.komya_is_staff());
create policy komya_networks_delete on public.networks
  for delete to authenticated using (owner_id = (select auth.uid()) or public.komya_is_staff());

drop policy if exists komya_offers_insert on public.offers;
drop policy if exists komya_offers_manage on public.offers;
drop policy if exists komya_offers_read on public.offers;
create policy komya_offers_read on public.offers
  for select to authenticated using (
    status = 'published' or author_id = (select auth.uid()) or public.komya_is_staff()
  );
create policy komya_offers_insert on public.offers
  for insert to authenticated with check (
    (author_id = (select auth.uid()) and public.komya_active())
    or public.komya_is_staff()
  );
create policy komya_offers_update on public.offers
  for update to authenticated
  using (author_id = (select auth.uid()) or public.komya_is_staff())
  with check (author_id = (select auth.uid()) or public.komya_is_staff());
create policy komya_offers_delete on public.offers
  for delete to authenticated using (author_id = (select auth.uid()) or public.komya_is_staff());

drop policy if exists komya_resources_owner_delete on public.resources;
drop policy if exists komya_resources_provider_insert on public.resources;
drop policy if exists komya_resources_provider_update on public.resources;
drop policy if exists komya_resources_read on public.resources;
drop policy if exists komya_resources_staff on public.resources;
create policy komya_resources_read on public.resources
  for select to authenticated using (
    (
      published and suspended_at is null
      and (expires_at is null or expires_at > now())
    )
    or created_by = (select auth.uid()) or public.komya_is_staff()
  );
create policy komya_resources_insert on public.resources
  for insert to authenticated with check (
    (
      created_by = (select auth.uid()) and public.komya_is_provider()
      and public.komya_active() and (expires_at is null or expires_at > now())
    )
    or public.komya_is_staff()
  );
create policy komya_resources_update on public.resources
  for update to authenticated
  using (created_by = (select auth.uid()) or public.komya_is_staff())
  with check (created_by = (select auth.uid()) or public.komya_is_staff());
create policy komya_resources_delete on public.resources
  for delete to authenticated using (created_by = (select auth.uid()) or public.komya_is_staff());
