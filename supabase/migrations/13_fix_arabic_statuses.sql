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
