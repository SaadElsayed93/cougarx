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
