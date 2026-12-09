-- ============================================================================
-- Add "شخصي / Personal" status to all existing workspaces & seed trigger
-- ============================================================================

-- Add to all existing groups that don't already have a 'Personal' status
insert into public.statuses (group_id, name_ar, name_en, color, sort_order, is_default)
select g.id, 'شخصي', 'Personal', '#6366f1', 0, false
from public.groups g
where not exists (
  select 1 from public.statuses s
  where s.group_id = g.id and lower(s.name_en) = 'personal'
);

-- Update trigger so future Personal Vaults default to 'شخصي / Personal'
-- and Work Groups include 'شخصي / Personal' while defaulting to 'شغالين عليه / In Progress'
create or replace function public.seed_default_statuses()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.statuses (group_id, name_ar, name_en, color, sort_order, is_default)
  values
    (new.id, 'شخصي', 'Personal', '#6366f1', 0, new.is_personal),
    (new.id, 'شغالين عليه', 'In Progress', '#3b82f6', 1, not new.is_personal),
    (new.id, 'جاهز', 'Ready', '#06b6d4', 2, false),
    (new.id, 'معروض للبيع', 'Listed', '#a855f7', 3, false),
    (new.id, 'اتباع', 'Sold', '#10b981', 4, false),
    (new.id, 'مشكلة / باند', 'Issue / Banned', '#ef4444', 5, false);
  return new;
end;
$$;
