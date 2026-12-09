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
