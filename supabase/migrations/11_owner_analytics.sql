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
