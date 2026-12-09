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
