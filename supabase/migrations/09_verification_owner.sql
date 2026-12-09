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
