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
