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
