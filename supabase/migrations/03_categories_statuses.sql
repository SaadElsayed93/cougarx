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
