-- ============================================================================
-- Stage 1.6: Row Level Security (RLS) Policies for All Tables
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.categories enable row level security;
alter table public.statuses enable row level security;
alter table public.accounts enable row level security;
alter table public.account_images enable row level security;
alter table public.activity_logs enable row level security;

-- ---- PROFILES ----
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ---- GROUPS ----
drop policy if exists "groups_select_members" on public.groups;
create policy "groups_select_members"
  on public.groups for select
  to authenticated
  using (owner_id = auth.uid() or public.is_group_member(id));

drop policy if exists "groups_insert_non_personal" on public.groups;
create policy "groups_insert_non_personal"
  on public.groups for insert
  to authenticated
  with check (owner_id = auth.uid() and is_personal = false);

drop policy if exists "groups_update_admins" on public.groups;
create policy "groups_update_admins"
  on public.groups for update
  to authenticated
  using (public.is_group_admin(id))
  with check (public.is_group_admin(id));

drop policy if exists "groups_delete_admins_non_personal" on public.groups;
create policy "groups_delete_admins_non_personal"
  on public.groups for delete
  to authenticated
  using (public.is_group_admin(id) and is_personal = false);

-- ---- GROUP MEMBERS ----
drop policy if exists "group_members_select_members" on public.group_members;
create policy "group_members_select_members"
  on public.group_members for select
  to authenticated
  using (public.is_group_member(group_id));

drop policy if exists "group_members_insert_admins" on public.group_members;
create policy "group_members_insert_admins"
  on public.group_members for insert
  to authenticated
  with check (
    public.is_group_admin(group_id)
    and not exists (
      select 1 from public.groups g where g.id = group_id and g.is_personal = true
    )
  );

drop policy if exists "group_members_update_admins" on public.group_members;
create policy "group_members_update_admins"
  on public.group_members for update
  to authenticated
  using (
    public.is_group_admin(group_id)
    and not exists (
      select 1 from public.groups g where g.id = group_id and g.is_personal = true
    )
  )
  with check (
    public.is_group_admin(group_id)
    and not exists (
      select 1 from public.groups g where g.id = group_id and g.is_personal = true
    )
  );

drop policy if exists "group_members_delete_admins_or_self" on public.group_members;
create policy "group_members_delete_admins_or_self"
  on public.group_members for delete
  to authenticated
  using (
    (public.is_group_admin(group_id) or user_id = auth.uid())
    and not exists (
      select 1 from public.groups g where g.id = group_id and g.is_personal = true
    )
  );

-- ---- CATEGORIES ----
-- Any group member can view and create categories; ONLY admins can update/delete
drop policy if exists "categories_select_members" on public.categories;
create policy "categories_select_members"
  on public.categories for select
  to authenticated
  using (public.is_group_member(group_id));

drop policy if exists "categories_insert_members" on public.categories;
create policy "categories_insert_members"
  on public.categories for insert
  to authenticated
  with check (public.is_group_member(group_id));

drop policy if exists "categories_update_admins" on public.categories;
create policy "categories_update_admins"
  on public.categories for update
  to authenticated
  using (public.is_group_admin(group_id))
  with check (public.is_group_admin(group_id));

drop policy if exists "categories_delete_admins" on public.categories;
create policy "categories_delete_admins"
  on public.categories for delete
  to authenticated
  using (public.is_group_admin(group_id));

-- ---- STATUSES ----
-- Any group member can view; ONLY admins can create/update/delete
drop policy if exists "statuses_select_members" on public.statuses;
create policy "statuses_select_members"
  on public.statuses for select
  to authenticated
  using (public.is_group_member(group_id));

drop policy if exists "statuses_insert_admins" on public.statuses;
create policy "statuses_insert_admins"
  on public.statuses for insert
  to authenticated
  with check (public.is_group_admin(group_id));

drop policy if exists "statuses_update_admins" on public.statuses;
create policy "statuses_update_admins"
  on public.statuses for update
  to authenticated
  using (public.is_group_admin(group_id))
  with check (public.is_group_admin(group_id));

drop policy if exists "statuses_delete_admins" on public.statuses;
create policy "statuses_delete_admins"
  on public.statuses for delete
  to authenticated
  using (public.is_group_admin(group_id));

-- ---- ACCOUNTS ----
-- Members view all accounts & insert their own; creator or admin can update/trash/restore; ONLY admin can permanently delete
drop policy if exists "accounts_select_members" on public.accounts;
create policy "accounts_select_members"
  on public.accounts for select
  to authenticated
  using (public.is_group_member(group_id));

drop policy if exists "accounts_insert_members" on public.accounts;
create policy "accounts_insert_members"
  on public.accounts for insert
  to authenticated
  with check (
    public.is_group_member(group_id)
    and created_by = auth.uid()
  );

drop policy if exists "accounts_update_creator_or_admin" on public.accounts;
create policy "accounts_update_creator_or_admin"
  on public.accounts for update
  to authenticated
  using (
    public.is_group_member(group_id)
    and (public.is_group_admin(group_id) or created_by = auth.uid())
  )
  with check (
    public.is_group_member(group_id)
    and (public.is_group_admin(group_id) or created_by = auth.uid())
  );

drop policy if exists "accounts_delete_admins_only" on public.accounts;
create policy "accounts_delete_admins_only"
  on public.accounts for delete
  to authenticated
  using (public.is_group_admin(group_id));

-- ---- ACCOUNT IMAGES ----
drop policy if exists "account_images_select_members" on public.account_images;
create policy "account_images_select_members"
  on public.account_images for select
  to authenticated
  using (public.is_group_member(group_id));

drop policy if exists "account_images_insert_creator_or_admin" on public.account_images;
create policy "account_images_insert_creator_or_admin"
  on public.account_images for insert
  to authenticated
  with check (
    public.is_group_member(group_id)
    and (
      public.is_group_admin(group_id)
      or exists (
        select 1 from public.accounts a
        where a.id = account_id and a.created_by = auth.uid()
      )
    )
  );

drop policy if exists "account_images_delete_creator_or_admin" on public.account_images;
create policy "account_images_delete_creator_or_admin"
  on public.account_images for delete
  to authenticated
  using (
    public.is_group_member(group_id)
    and (public.is_group_admin(group_id) or created_by = auth.uid())
  );

-- ---- ACTIVITY LOGS ----
-- Tamper-proof: ONLY group admins can read; only SECURITY DEFINER triggers write
drop policy if exists "activity_logs_select_admins_only" on public.activity_logs;
create policy "activity_logs_select_admins_only"
  on public.activity_logs for select
  to authenticated
  using (public.is_group_admin(group_id));
