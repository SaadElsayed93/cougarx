-- ============================================================================
-- CougarX Full Database Schema (UTF-8)
-- Paste this entire file into Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

-- ============================================================================
-- Stage 1.1: Profiles Table & Auth User Trigger
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper function to auto-update updated_at columns
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Profiles table synced with auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_email on public.profiles (lower(email));

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Automatically create a profile whenever a user signs up (Email, Google, Facebook)
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(coalesce(new.email, 'user'), '@', 1)
    ),
    coalesce(
      new.raw_user_meta_data ->> 'avatar_url',
      new.raw_user_meta_data ->> 'picture'
    )
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(public.profiles.full_name, excluded.full_name),
        avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();


-- ============================================================================
-- Stage 1.2: Groups (Workspaces & Personal Vault), Group Members & Helpers
-- ============================================================================

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  avatar_url text,
  is_personal boolean not null default false,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  invite_code text unique,
  invite_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Each user can have at most ONE personal vault
create unique index if not exists idx_groups_single_personal_per_user
  on public.groups (owner_id)
  where is_personal = true;

create index if not exists idx_groups_owner_id on public.groups (owner_id);
create index if not exists idx_groups_invite_code on public.groups (invite_code) where invite_code is not null;

drop trigger if exists trg_groups_updated_at on public.groups;
create trigger trg_groups_updated_at
  before update on public.groups
  for each row execute function public.set_updated_at();

create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  unique (group_id, user_id)
);

create index if not exists idx_group_members_group_id on public.group_members (group_id);
create index if not exists idx_group_members_user_id on public.group_members (user_id);

-- SECURITY DEFINER helpers to prevent infinite recursion inside RLS policies
create or replace function public.is_group_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.group_members gm
    where gm.group_id = p_group_id
      and gm.user_id = auth.uid()
  );
$$;

create or replace function public.is_group_admin(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.group_members gm
    where gm.group_id = p_group_id
      and gm.user_id = auth.uid()
      and gm.role = 'admin'
  );
$$;

-- Automatically add the group owner as an admin member when a group is created
create or replace function public.handle_new_group_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.group_members (group_id, user_id, role)
  values (new.id, new.owner_id, 'admin')
  on conflict (group_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_groups_add_owner on public.groups;
create trigger trg_groups_add_owner
  after insert on public.groups
  for each row execute function public.handle_new_group_owner();

-- Automatically create a Personal Vault whenever a new profile is created
create or replace function public.handle_new_profile_personal_vault()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.groups (name, description, is_personal, owner_id, invite_enabled)
  values (
    'Personal Vault',
    'Private personal accounts vault',
    true,
    new.id,
    false
  )
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists trg_profiles_create_personal_vault on public.profiles;
create trigger trg_profiles_create_personal_vault
  after insert on public.profiles
  for each row execute function public.handle_new_profile_personal_vault();


-- ============================================================================
-- Stage 1.3: Categories (with Custom Fields JSONB) & Statuses (with Defaults)
-- ============================================================================

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  name text not null,
  description text,
  image_url text,
  color text default '#6366f1',
  fields_schema jsonb not null default '[]'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_categories_group_id on public.categories (group_id);

drop trigger if exists trg_categories_updated_at on public.categories;
create trigger trg_categories_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

create table if not exists public.statuses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  name_ar text not null,
  name_en text not null,
  color text not null default '#6366f1',
  sort_order integer not null default 0,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_statuses_group_id on public.statuses (group_id, sort_order);

-- Seed the 5 default statuses whenever a new group (or personal vault) is created
create or replace function public.seed_default_statuses()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.statuses (group_id, name_ar, name_en, color, sort_order, is_default)
  values
    (new.id, 'شغالين عليه', 'In Progress', '#3b82f6', 1, true),
    (new.id, 'جاهز', 'Ready', '#06b6d4', 2, false),
    (new.id, 'معروض للبيع', 'Listed', '#a855f7', 3, false),
    (new.id, 'اتباع', 'Sold', '#10b981', 4, false),
    (new.id, 'مشكلة / باند', 'Issue / Banned', '#ef4444', 5, false);
  return new;
end;
$$;

drop trigger if exists trg_groups_seed_statuses on public.groups;
create trigger trg_groups_seed_statuses
  after insert on public.groups
  for each row execute function public.seed_default_statuses();


-- ============================================================================
-- Stage 1.4: Accounts Vault & Account Screenshots/Images Tables
-- ============================================================================

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete restrict,
  status_id uuid references public.statuses(id) on delete set null,
  title text not null,
  field_values jsonb not null default '{}'::jsonb,
  notes text,
  -- Optional business / sales fields
  purchase_price numeric(12, 2),
  selling_price numeric(12, 2),
  currency text not null default 'USD',
  sold_at timestamptz,
  buyer_info text,
  sale_platform text,
  -- Ownership & Soft Delete (Trash)
  created_by uuid not null references public.profiles(id) on delete restrict,
  updated_by uuid references public.profiles(id) on delete set null,
  deleted_at timestamptz,
  deleted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_accounts_group_active
  on public.accounts (group_id, created_at desc)
  where deleted_at is null;

create index if not exists idx_accounts_group_trash
  on public.accounts (group_id, deleted_at desc)
  where deleted_at is not null;

create index if not exists idx_accounts_category_id on public.accounts (category_id);
create index if not exists idx_accounts_status_id on public.accounts (status_id);
create index if not exists idx_accounts_created_by on public.accounts (created_by);
create index if not exists idx_accounts_field_values_gin on public.accounts using gin (field_values);

drop trigger if exists trg_accounts_updated_at on public.accounts;
create trigger trg_accounts_updated_at
  before update on public.accounts
  for each row execute function public.set_updated_at();

create table if not exists public.account_images (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  storage_path text not null,
  url text not null,
  caption text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_account_images_account_id on public.account_images (account_id);
create index if not exists idx_account_images_group_id on public.account_images (group_id);


-- ============================================================================
-- Stage 1.5: Activity Logs Table & Automatic Audit Triggers
-- ============================================================================

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  entity_title text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_activity_logs_group_created
  on public.activity_logs (group_id, created_at desc);

create index if not exists idx_activity_logs_actor_id
  on public.activity_logs (actor_id);

-- Audit trigger for accounts
create or replace function public.log_account_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_action text;
  v_meta jsonb := '{}'::jsonb;
begin
  if tg_op = 'INSERT' then
    v_action := 'account.created';
    v_meta := jsonb_build_object(
      'category_id', new.category_id,
      'status_id', new.status_id
    );
    insert into public.activity_logs (group_id, actor_id, action, entity_type, entity_id, entity_title, metadata)
    values (new.group_id, coalesce(v_actor, new.created_by), v_action, 'account', new.id, new.title, v_meta);
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.deleted_at is null and new.deleted_at is not null then
      v_action := 'account.trashed';
    elsif old.deleted_at is not null and new.deleted_at is null then
      v_action := 'account.restored';
    elsif old.status_id is distinct from new.status_id then
      v_action := 'account.status_changed';
      v_meta := jsonb_build_object(
        'old_status_id', old.status_id,
        'new_status_id', new.status_id
      );
    else
      v_action := 'account.updated';
    end if;

    insert into public.activity_logs (group_id, actor_id, action, entity_type, entity_id, entity_title, metadata)
    values (new.group_id, coalesce(v_actor, new.updated_by, new.created_by), v_action, 'account', new.id, new.title, v_meta);
    return new;
  end if;

  if tg_op = 'DELETE' then
    if exists (select 1 from public.groups where id = old.group_id) then
      insert into public.activity_logs (group_id, actor_id, action, entity_type, entity_id, entity_title, metadata)
      values (old.group_id, v_actor, 'account.permanently_deleted', 'account', old.id, old.title, '{}'::jsonb);
    end if;
    return old;
  end if;

  return null;
end;
$$;

drop trigger if exists trg_accounts_audit on public.accounts;
create trigger trg_accounts_audit
  after insert or update or delete on public.accounts
  for each row execute function public.log_account_activity();

-- Audit trigger for categories
create or replace function public.log_category_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    insert into public.activity_logs (group_id, actor_id, action, entity_type, entity_id, entity_title)
    values (new.group_id, coalesce(v_actor, new.created_by), 'category.created', 'category', new.id, new.name);
    return new;
  elsif tg_op = 'UPDATE' then
    insert into public.activity_logs (group_id, actor_id, action, entity_type, entity_id, entity_title)
    values (new.group_id, v_actor, 'category.updated', 'category', new.id, new.name);
    return new;
  elsif tg_op = 'DELETE' then
    if exists (select 1 from public.groups where id = old.group_id) then
      insert into public.activity_logs (group_id, actor_id, action, entity_type, entity_id, entity_title)
      values (old.group_id, v_actor, 'category.deleted', 'category', old.id, old.name);
    end if;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_categories_audit on public.categories;
create trigger trg_categories_audit
  after insert or update or delete on public.categories
  for each row execute function public.log_category_activity();

-- Audit trigger for group_members
create or replace function public.log_member_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_target_email text;
begin
  if tg_op = 'INSERT' then
    select email into v_target_email from public.profiles where id = new.user_id;
    insert into public.activity_logs (group_id, actor_id, action, entity_type, entity_id, entity_title, metadata)
    values (
      new.group_id,
      coalesce(v_actor, new.user_id),
      'member.added',
      'member',
      new.user_id,
      coalesce(v_target_email, new.user_id::text),
      jsonb_build_object('role', new.role)
    );
    return new;
  elsif tg_op = 'UPDATE' then
    if old.role is distinct from new.role then
      select email into v_target_email from public.profiles where id = new.user_id;
      insert into public.activity_logs (group_id, actor_id, action, entity_type, entity_id, entity_title, metadata)
      values (
        new.group_id,
        v_actor,
        'member.role_changed',
        'member',
        new.user_id,
        coalesce(v_target_email, new.user_id::text),
        jsonb_build_object('old_role', old.role, 'new_role', new.role)
      );
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    if exists (select 1 from public.groups where id = old.group_id) then
      select email into v_target_email from public.profiles where id = old.user_id;
      insert into public.activity_logs (group_id, actor_id, action, entity_type, entity_id, entity_title)
      values (
        old.group_id,
        coalesce(v_actor, old.user_id),
        'member.removed',
        'member',
        old.user_id,
        coalesce(v_target_email, old.user_id::text)
      );
    end if;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_group_members_audit on public.group_members;
create trigger trg_group_members_audit
  after insert or update or delete on public.group_members
  for each row execute function public.log_member_activity();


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


-- ============================================================================
-- Stage 1.7: Storage Buckets & RLS Policies (Avatars + Private Screenshots)
-- ============================================================================

-- 1) Public bucket for user avatars, group avatars, and category icons
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cougarx-avatars',
  'cougarx-avatars',
  true,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2) Private bucket for sensitive account screenshots (protected by group membership RLS)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cougarx-screenshots',
  'cougarx-screenshots',
  false,
  10485760, -- 10 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Helper to safely parse UUID from storage folder path without throwing
create or replace function public.try_cast_uuid(p_text text)
returns uuid
language plpgsql
immutable
as $$
begin
  return p_text::uuid;
exception when others then
  return null;
end;
$$;

-- ---- Policies for cougarx-avatars ----
-- Path format: profiles/<user_id>/<file> OR groups/<group_id>/<file>
drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read"
  on storage.objects for select
  to public
  using (bucket_id = 'cougarx-avatars');

drop policy if exists "avatars_authenticated_upload" on storage.objects;
create policy "avatars_authenticated_upload"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'cougarx-avatars'
    and (
      ((storage.foldername(name))[1] = 'profiles' and (storage.foldername(name))[2] = auth.uid()::text)
      or
      ((storage.foldername(name))[1] = 'groups' and public.is_group_member(public.try_cast_uuid((storage.foldername(name))[2])))
    )
  );

drop policy if exists "avatars_authenticated_update" on storage.objects;
create policy "avatars_authenticated_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'cougarx-avatars'
    and (
      ((storage.foldername(name))[1] = 'profiles' and (storage.foldername(name))[2] = auth.uid()::text)
      or
      ((storage.foldername(name))[1] = 'groups' and public.is_group_member(public.try_cast_uuid((storage.foldername(name))[2])))
    )
  );

drop policy if exists "avatars_authenticated_delete" on storage.objects;
create policy "avatars_authenticated_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'cougarx-avatars'
    and (
      ((storage.foldername(name))[1] = 'profiles' and (storage.foldername(name))[2] = auth.uid()::text)
      or
      ((storage.foldername(name))[1] = 'groups' and public.is_group_admin(public.try_cast_uuid((storage.foldername(name))[2])))
    )
  );

-- ---- Policies for cougarx-screenshots (STRICTLY PRIVATE TO GROUP MEMBERS) ----
-- Path format: <group_id>/<account_id>/<file>
drop policy if exists "screenshots_group_members_read" on storage.objects;
create policy "screenshots_group_members_read"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'cougarx-screenshots'
    and public.is_group_member(public.try_cast_uuid((storage.foldername(name))[1]))
  );

drop policy if exists "screenshots_group_members_upload" on storage.objects;
create policy "screenshots_group_members_upload"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'cougarx-screenshots'
    and public.is_group_member(public.try_cast_uuid((storage.foldername(name))[1]))
  );

drop policy if exists "screenshots_group_members_delete" on storage.objects;
create policy "screenshots_group_members_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'cougarx-screenshots'
    and (
      public.is_group_admin(public.try_cast_uuid((storage.foldername(name))[1]))
      or owner = auth.uid()
    )
  );


-- ============================================================================
-- Stage 1.8: RPC Functions (Invites, Import Categories, Trash) & Realtime
-- ============================================================================

-- 1) Add a member to a group by email (Admin only, non-personal group)
create or replace function public.add_member_by_email(
  p_group_id uuid,
  p_email text,
  p_role text default 'member'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_personal boolean;
  v_target_user_id uuid;
  v_clean_role text;
begin
  if not public.is_group_admin(p_group_id) then
    raise exception 'Only group admins can add members';
  end if;

  select is_personal into v_is_personal from public.groups where id = p_group_id;
  if v_is_personal is true then
    raise exception 'Cannot add members to a personal vault';
  end if;

  v_clean_role := case when p_role = 'admin' then 'admin' else 'member' end;

  select id into v_target_user_id
  from public.profiles
  where lower(email) = lower(trim(p_email))
  limit 1;

  if v_target_user_id is null then
    raise exception 'No registered user found with this email';
  end if;

  insert into public.group_members (group_id, user_id, role)
  values (p_group_id, v_target_user_id, v_clean_role)
  on conflict (group_id, user_id) do update set role = excluded.role;

  return jsonb_build_object(
    'user_id', v_target_user_id,
    'role', v_clean_role
  );
end;
$$;

-- 2) Generate or regenerate a group's invite code (Admin only)
create or replace function public.regenerate_invite_code(
  p_group_id uuid,
  p_enabled boolean default true
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_personal boolean;
  v_code text;
begin
  if not public.is_group_admin(p_group_id) then
    raise exception 'Only group admins can manage invite links';
  end if;

  select is_personal into v_is_personal from public.groups where id = p_group_id;
  if v_is_personal is true then
    raise exception 'Personal vaults cannot have invite links';
  end if;

  v_code := encode(gen_random_bytes(12), 'hex');

  update public.groups
  set invite_code = v_code,
      invite_enabled = p_enabled
  where id = p_group_id;

  return v_code;
end;
$$;

-- 3) Safely preview basic group info for an invite link before joining
create or replace function public.get_invite_preview(p_invite_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group record;
  v_member_count integer;
begin
  select id, name, description, avatar_url
  into v_group
  from public.groups
  where invite_code = trim(p_invite_code)
    and invite_enabled = true
    and is_personal = false
  limit 1;

  if v_group.id is null then
    return null;
  end if;

  select count(*) into v_member_count
  from public.group_members
  where group_id = v_group.id;

  return jsonb_build_object(
    'id', v_group.id,
    'name', v_group.name,
    'description', v_group.description,
    'avatar_url', v_group.avatar_url,
    'member_count', v_member_count,
    'already_member', public.is_group_member(v_group.id)
  );
end;
$$;

-- 4) Join a group using an active invite code
create or replace function public.join_group_by_invite(p_invite_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_group record;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select id, name
  into v_group
  from public.groups
  where invite_code = trim(p_invite_code)
    and invite_enabled = true
    and is_personal = false
  limit 1;

  if v_group.id is null then
    raise exception 'Invalid or expired invite link';
  end if;

  insert into public.group_members (group_id, user_id, role)
  values (v_group.id, v_uid, 'member')
  on conflict (group_id, user_id) do nothing;

  return jsonb_build_object(
    'group_id', v_group.id,
    'group_name', v_group.name
  );
end;
$$;

-- 5) Import categories from a source group into a target group (empty: ZERO accounts copied)
create or replace function public.import_categories_from_group(
  p_source_group_id uuid,
  p_target_group_id uuid,
  p_category_ids uuid[]
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_inserted integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_group_member(p_source_group_id) then
    raise exception 'You are not a member of the source group';
  end if;

  if not public.is_group_member(p_target_group_id) then
    raise exception 'You are not a member of the target workspace';
  end if;

  if p_source_group_id = p_target_group_id then
    raise exception 'Source and target workspaces must be different';
  end if;

  insert into public.categories (
    group_id,
    name,
    description,
    image_url,
    color,
    fields_schema,
    created_by
  )
  select
    p_target_group_id,
    c.name,
    c.description,
    c.image_url,
    c.color,
    c.fields_schema,
    v_uid
  from public.categories c
  where c.group_id = p_source_group_id
    and c.id = any(p_category_ids);

  get diagnostics v_inserted = row_count;
  return v_inserted;
end;
$$;

-- 6) Permanently empty Trash for a group (Admin only)
create or replace function public.empty_group_trash(p_group_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer := 0;
begin
  if not public.is_group_admin(p_group_id) then
    raise exception 'Only group admins can empty trash';
  end if;

  delete from public.accounts
  where group_id = p_group_id
    and deleted_at is not null;

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

-- 7) Safety helper: ensure the currently authenticated user has a profile & personal vault
create or replace function public.ensure_user_setup()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_name text;
  v_avatar text;
  v_personal_group_id uuid;
begin
  if v_uid is null then
    return null;
  end if;

  select
    coalesce(email, ''),
    coalesce(raw_user_meta_data ->> 'full_name', raw_user_meta_data ->> 'name', split_part(coalesce(email, 'user'), '@', 1)),
    coalesce(raw_user_meta_data ->> 'avatar_url', raw_user_meta_data ->> 'picture')
  into v_email, v_name, v_avatar
  from auth.users
  where id = v_uid;

  insert into public.profiles (id, email, full_name, avatar_url)
  values (v_uid, v_email, v_name, v_avatar)
  on conflict (id) do nothing;

  select id into v_personal_group_id
  from public.groups
  where owner_id = v_uid and is_personal = true
  limit 1;

  if v_personal_group_id is null then
    insert into public.groups (name, description, is_personal, owner_id, invite_enabled)
    values ('Personal Vault', 'Private personal accounts vault', true, v_uid, false)
    returning id into v_personal_group_id;
  end if;

  return v_personal_group_id;
end;
$$;

-- 8) Enable Supabase Realtime on core tables (idempotent)
do $$
declare
  v_table text;
  v_tables text[] := array[
    'groups',
    'group_members',
    'categories',
    'statuses',
    'accounts',
    'account_images',
    'activity_logs'
  ];
begin
  foreach v_table in array v_tables loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end;
$$;


-- ============================================================================
-- Stage 3.6: Server Owner, Verification Badges & Delegated Verifier Permissions
-- ============================================================================

alter table public.profiles
  add column if not exists is_owner boolean not null default false,
  add column if not exists is_verified boolean not null default false,
  add column if not exists can_manage_verification boolean not null default false,
  add column if not exists verification_tier text,
  add column if not exists verified_at timestamptz,
  add column if not exists verified_by uuid references public.profiles(id) on delete set null;

alter table public.profiles
  drop constraint if exists profiles_verification_tier_check;

alter table public.profiles
  add constraint profiles_verification_tier_check
  check (verification_tier in ('owner', 'verified', 'pro', 'partner', 'vip', 'staff'));

-- Prevent regular users from tampering with owner/verification columns via client UPDATE
create or replace function public.protect_profile_privilege_columns()
returns trigger
language plpgsql
as $$
begin
  -- Allow changes only when executed by a SECURITY DEFINER RPC (current_setting flag) or service/postgres role
  if current_setting('app.bypass_privilege_guard', true) = 'on'
     or current_user in ('postgres', 'supabase_admin', 'service_role') then
    return new;
  end if;

  if new.is_owner is distinct from old.is_owner
     or new.is_verified is distinct from old.is_verified
     or new.can_manage_verification is distinct from old.can_manage_verification
     or new.verification_tier is distinct from old.verification_tier
     or new.verified_at is distinct from old.verified_at
     or new.verified_by is distinct from old.verified_by then
    raise exception 'You do not have permission to modify verification or owner status';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_protect_privileges on public.profiles;
create trigger trg_profiles_protect_privileges
  before update on public.profiles
  for each row execute function public.protect_profile_privilege_columns();

-- Helper: check if current user is owner or delegated verifier
create or replace function public.can_current_user_verify()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and (is_owner = true or can_manage_verification = true)
  );
$$;

-- RPC 1: List users for the Verification Admin Panel (Owner or Delegated Verifiers only)
create or replace function public.list_users_for_verification(p_search text default '')
returns table (
  id uuid,
  email text,
  full_name text,
  avatar_url text,
  is_owner boolean,
  is_verified boolean,
  can_manage_verification boolean,
  verification_tier text,
  verified_at timestamptz,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_current_user_verify() then
    raise exception 'Permission denied';
  end if;

  return query
  select
    p.id,
    p.email,
    p.full_name,
    p.avatar_url,
    p.is_owner,
    p.is_verified,
    p.can_manage_verification,
    p.verification_tier,
    p.verified_at,
    p.created_at
  from public.profiles p
  where p_search is null
     or trim(p_search) = ''
     or lower(p.email) like '%' || lower(trim(p_search)) || '%'
     or lower(coalesce(p.full_name, '')) like '%' || lower(trim(p_search)) || '%'
  order by p.is_owner desc, p.is_verified desc, p.created_at desc
  limit 100;
end;
$$;

-- RPC 2: Grant or revoke Verification Badge (Owner or Delegated Verifiers)
create or replace function public.set_user_verification(
  p_target_user_id uuid,
  p_verified boolean,
  p_tier text default 'verified'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller record;
  v_target record;
  v_clean_tier text;
begin
  select id, is_owner, can_manage_verification into v_caller
  from public.profiles
  where id = auth.uid();

  if v_caller.id is null or (not v_caller.is_owner and not v_caller.can_manage_verification) then
    raise exception 'Only the server owner or authorized verifiers can manage verification';
  end if;

  select id, is_owner into v_target
  from public.profiles
  where id = p_target_user_id;

  if v_target.id is null then
    raise exception 'Target user not found';
  end if;

  if v_target.is_owner and not v_caller.is_owner then
    raise exception 'Cannot modify server owner verification';
  end if;

  v_clean_tier := case
    when not p_verified then null
    when v_target.is_owner then 'owner'
    when p_tier in ('verified', 'pro', 'partner', 'vip', 'staff') then p_tier
    else 'verified'
  end;

  perform set_config('app.bypass_privilege_guard', 'on', true);

  update public.profiles
  set is_verified = p_verified,
      verification_tier = v_clean_tier,
      verified_at = case when p_verified then now() else null end,
      verified_by = case when p_verified then v_caller.id else null end
  where id = p_target_user_id;

  return jsonb_build_object(
    'user_id', p_target_user_id,
    'is_verified', p_verified,
    'verification_tier', v_clean_tier
  );
end;
$$;

-- RPC 3: Grant or revoke delegated Verifier Permission (SERVER OWNER ONLY)
create or replace function public.set_verifier_permission(
  p_target_user_id uuid,
  p_can_manage boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_owner boolean;
begin
  select is_owner into v_is_owner
  from public.profiles
  where id = auth.uid();

  if v_is_owner is not true then
    raise exception 'Only the server owner can grant or revoke verifier permissions';
  end if;

  perform set_config('app.bypass_privilege_guard', 'on', true);

  update public.profiles
  set can_manage_verification = p_can_manage
  where id = p_target_user_id
    and is_owner = false;

  return jsonb_build_object(
    'user_id', p_target_user_id,
    'can_manage_verification', p_can_manage
  );
end;
$$;


-- ============================================================================
-- Stage 3.6c: Explicit PostgreSQL Grants for Authenticated Role (RLS remains enforced)
-- ============================================================================

grant usage on schema public to authenticated;
grant usage on schema public to anon;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
grant execute on function public.get_invite_preview(text) to anon;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;

alter default privileges in schema public
  grant usage, select on sequences to authenticated;

alter default privileges in schema public
  grant execute on functions to authenticated;


-- ============================================================================
-- Stage 3.7: Privacy-First Server Owner Analytics (Aggregate Counts Only)
-- ============================================================================

-- Lightweight anonymous visits table (no sensitive user data stored)
create table if not exists public.site_visits (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null,
  path text not null default '/',
  is_authenticated boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_site_visits_created_at on public.site_visits (created_at desc);
create index if not exists idx_site_visits_visitor_created on public.site_visits (visitor_id, created_at desc);

alter table public.site_visits enable row level security;
-- No direct client SELECT/INSERT/UPDATE/DELETE policies; handled safely via RPCs only.

-- Public RPC to record a visit (throttled per visitor_id within 30 minutes)
create or replace function public.record_site_visit(
  p_visitor_id text,
  p_path text default '/'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_id text := left(coalesce(nullif(trim(p_visitor_id), ''), 'anon'), 64);
  v_clean_path text := left(coalesce(nullif(trim(p_path), ''), '/'), 120);
begin
  -- Avoid flooding: only insert if this visitor hasn't logged a visit in the last 30 minutes
  if not exists (
    select 1 from public.site_visits
    where visitor_id = v_clean_id
      and created_at > now() - interval '30 minutes'
  ) then
    insert into public.site_visits (visitor_id, path, is_authenticated)
    values (v_clean_id, v_clean_path, auth.uid() is not null);
  end if;
end;
$$;

grant execute on function public.record_site_visit(text, text) to anon, authenticated;

-- SERVER OWNER ONLY: returns strictly aggregate platform stats (ZERO private account details)
create or replace function public.get_owner_dashboard_stats()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_owner boolean;
  v_total_users bigint;
  v_users_today bigint;
  v_users_7d bigint;
  v_verified_users bigint;
  v_total_work_groups bigint;
  v_total_accounts bigint;
  v_total_categories bigint;
  v_total_images bigint;
  v_total_visits bigint;
  v_visits_today bigint;
  v_unique_visitors_today bigint;
  v_db_size_bytes bigint;
  v_storage_size_bytes bigint;
  v_mau_30d bigint;
  v_tier_breakdown jsonb;
  v_daily_series jsonb;
begin
  select is_owner into v_is_owner
  from public.profiles
  where id = auth.uid();

  if v_is_owner is not true then
    raise exception 'Only the server owner can access server analytics';
  end if;

  select count(*) into v_total_users from public.profiles;
  select count(*) into v_users_today from public.profiles where created_at >= date_trunc('day', now());
  select count(*) into v_users_7d from public.profiles where created_at >= now() - interval '7 days';
  select count(*) into v_verified_users from public.profiles where is_verified = true or is_owner = true;

  select count(*) into v_total_work_groups from public.groups where is_personal = false;
  select count(*) into v_total_accounts from public.accounts where deleted_at is null;
  select count(*) into v_total_categories from public.categories;
  select count(*) into v_total_images from public.account_images;

  select count(*) into v_total_visits from public.site_visits;
  select count(*) into v_visits_today from public.site_visits where created_at >= date_trunc('day', now());
  select count(distinct visitor_id) into v_unique_visitors_today
  from public.site_visits
  where created_at >= date_trunc('day', now());

  -- Real server resource usage vs Supabase Free Tier limits
  select pg_database_size(current_database()) into v_db_size_bytes;

  select coalesce(sum((metadata ->> 'size')::bigint), 0)
  into v_storage_size_bytes
  from storage.objects
  where bucket_id in ('cougarx-avatars', 'cougarx-screenshots');

  select count(*)
  into v_mau_30d
  from auth.users
  where coalesce(last_sign_in_at, created_at) >= now() - interval '30 days';

  select coalesce(jsonb_object_agg(tier_key, cnt), '{}'::jsonb)
  into v_tier_breakdown
  from (
    select coalesce(verification_tier, 'verified') as tier_key, count(*) as cnt
    from public.profiles
    where is_verified = true or is_owner = true
    group by 1
  ) t;

  select coalesce(jsonb_agg(row_to_json(d) order by d.day), '[]'::jsonb)
  into v_daily_series
  from (
    select
      to_char(gs.day, 'YYYY-MM-DD') as day,
      (select count(*) from public.site_visits sv where sv.created_at >= gs.day and sv.created_at < gs.day + interval '1 day') as visits,
      (select count(*) from public.profiles pr where pr.created_at >= gs.day and pr.created_at < gs.day + interval '1 day') as signups
    from generate_series(
      date_trunc('day', now()) - interval '6 days',
      date_trunc('day', now()),
      interval '1 day'
    ) as gs(day)
  ) d;

  return jsonb_build_object(
    'total_users', v_total_users,
    'users_today', v_users_today,
    'users_7d', v_users_7d,
    'verified_users', v_verified_users,
    'total_work_groups', v_total_work_groups,
    'total_accounts', v_total_accounts,
    'total_categories', v_total_categories,
    'total_images', v_total_images,
    'total_visits', v_total_visits,
    'visits_today', v_visits_today,
    'unique_visitors_today', v_unique_visitors_today,
    'db_size_bytes', v_db_size_bytes,
    'storage_size_bytes', v_storage_size_bytes,
    'mau_30d', v_mau_30d,
    'limits', jsonb_build_object(
      'db_limit_bytes', 524288000,
      'storage_limit_bytes', 1073741824,
      'mau_limit', 50000,
      'realtime_limit', 200
    ),
    'tier_breakdown', v_tier_breakdown,
    'daily_series', v_daily_series
  );
end;
$$;

grant execute on function public.get_owner_dashboard_stats() to authenticated;


-- ============================================================================
-- Fix: Allow group owner to read their newly inserted group during INSERT RETURNING
-- ============================================================================

drop policy if exists "groups_select_members" on public.groups;
create policy "groups_select_members"
  on public.groups for select
  to authenticated
  using (owner_id = auth.uid() or public.is_group_member(id));


-- ============================================================================
-- Fix: Repair UTF-8 Arabic labels in statuses table & seed_default_statuses()
-- ============================================================================

update public.statuses set name_ar = 'شغالين عليه' where name_en = 'In Progress';
update public.statuses set name_ar = 'جاهز' where name_en = 'Ready';
update public.statuses set name_ar = 'معروض للبيع' where name_en = 'Listed';
update public.statuses set name_ar = 'اتباع' where name_en = 'Sold';
update public.statuses set name_ar = 'مشكلة / باند' where name_en = 'Issue / Banned';

create or replace function public.seed_default_statuses()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.statuses (group_id, name_ar, name_en, color, sort_order, is_default)
  values
    (new.id, 'شغالين عليه', 'In Progress', '#3b82f6', 1, true),
    (new.id, 'جاهز', 'Ready', '#06b6d4', 2, false),
    (new.id, 'معروض للبيع', 'Listed', '#a855f7', 3, false),
    (new.id, 'اتباع', 'Sold', '#10b981', 4, false),
    (new.id, 'مشكلة / باند', 'Issue / Banned', '#ef4444', 5, false);
  return new;
end;
$$;


-- ============================================================================
-- Add "شخصي / Personal" status & set it as the default status for all workspaces
-- ============================================================================

-- Add to all existing groups that don't already have a 'Personal' status
insert into public.statuses (group_id, name_ar, name_en, color, sort_order, is_default)
select g.id, 'شخصي', 'Personal', '#6366f1', 0, true
from public.groups g
where not exists (
  select 1 from public.statuses s
  where s.group_id = g.id and lower(s.name_en) = 'personal'
);

-- Make 'Personal' the default status across existing workspaces
update public.statuses
set is_default = (lower(name_en) = 'personal');

-- Update trigger so all future workspaces default to 'شخصي / Personal'
create or replace function public.seed_default_statuses()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.statuses (group_id, name_ar, name_en, color, sort_order, is_default)
  values
    (new.id, 'شخصي', 'Personal', '#6366f1', 0, true),
    (new.id, 'شغالين عليه', 'In Progress', '#3b82f6', 1, false),
    (new.id, 'جاهز', 'Ready', '#06b6d4', 2, false),
    (new.id, 'معروض للبيع', 'Listed', '#a855f7', 3, false),
    (new.id, 'اتباع', 'Sold', '#10b981', 4, false),
    (new.id, 'مشكلة / باند', 'Issue / Banned', '#ef4444', 5, false);
  return new;
end;
$$;


-- ============================================================================
-- Role-based visibility for Account Statuses & Sales/Pricing fields
-- ============================================================================

alter table public.group_members
  add column if not exists can_view_sales boolean not null default false;

-- Existing admins always have access
update public.group_members
set can_view_sales = true
where role = 'admin';

-- Ensure future group owners get can_view_sales = true automatically
create or replace function public.handle_new_group_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.group_members (group_id, user_id, role, can_view_sales)
  values (new.id, new.owner_id, 'admin', true)
  on conflict (group_id, user_id) do nothing;
  return new;
end;
$$;
