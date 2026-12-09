-- ============================================================================
-- Fix: Allow group owner to read their newly inserted group during INSERT RETURNING
-- ============================================================================

drop policy if exists "groups_select_members" on public.groups;
create policy "groups_select_members"
  on public.groups for select
  to authenticated
  using (owner_id = auth.uid() or public.is_group_member(id));
