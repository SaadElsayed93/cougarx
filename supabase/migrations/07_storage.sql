-- ============================================================================
-- Stage 1.7: Storage Buckets & RLS Policies (Avatars + Private Screenshots)
-- ============================================================================

-- 1) Public bucket for user avatars, group avatars, and category icons
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cougarx-avatars',
  'cougarx-avatars',
  true,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2) Private bucket for sensitive account screenshots (protected by group membership RLS)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cougarx-screenshots',
  'cougarx-screenshots',
  false,
  10485760, -- 10 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Helper to safely parse UUID from storage folder path without throwing
create or replace function public.try_cast_uuid(p_text text)
returns uuid
language plpgsql
immutable
as $$
begin
  return p_text::uuid;
exception when others then
  return null;
end;
$$;

-- ---- Policies for cougarx-avatars ----
-- Path format: profiles/<user_id>/<file> OR groups/<group_id>/<file>
drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read"
  on storage.objects for select
  to public
  using (bucket_id = 'cougarx-avatars');

drop policy if exists "avatars_authenticated_upload" on storage.objects;
create policy "avatars_authenticated_upload"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'cougarx-avatars'
    and (
      ((storage.foldername(name))[1] = 'profiles' and (storage.foldername(name))[2] = auth.uid()::text)
      or
      ((storage.foldername(name))[1] = 'groups' and public.is_group_member(public.try_cast_uuid((storage.foldername(name))[2])))
    )
  );

drop policy if exists "avatars_authenticated_update" on storage.objects;
create policy "avatars_authenticated_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'cougarx-avatars'
    and (
      ((storage.foldername(name))[1] = 'profiles' and (storage.foldername(name))[2] = auth.uid()::text)
      or
      ((storage.foldername(name))[1] = 'groups' and public.is_group_member(public.try_cast_uuid((storage.foldername(name))[2])))
    )
  );

drop policy if exists "avatars_authenticated_delete" on storage.objects;
create policy "avatars_authenticated_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'cougarx-avatars'
    and (
      ((storage.foldername(name))[1] = 'profiles' and (storage.foldername(name))[2] = auth.uid()::text)
      or
      ((storage.foldername(name))[1] = 'groups' and public.is_group_admin(public.try_cast_uuid((storage.foldername(name))[2])))
    )
  );

-- ---- Policies for cougarx-screenshots (STRICTLY PRIVATE TO GROUP MEMBERS) ----
-- Path format: <group_id>/<account_id>/<file>
drop policy if exists "screenshots_group_members_read" on storage.objects;
create policy "screenshots_group_members_read"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'cougarx-screenshots'
    and public.is_group_member(public.try_cast_uuid((storage.foldername(name))[1]))
  );

drop policy if exists "screenshots_group_members_upload" on storage.objects;
create policy "screenshots_group_members_upload"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'cougarx-screenshots'
    and public.is_group_member(public.try_cast_uuid((storage.foldername(name))[1]))
  );

drop policy if exists "screenshots_group_members_delete" on storage.objects;
create policy "screenshots_group_members_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'cougarx-screenshots'
    and (
      public.is_group_admin(public.try_cast_uuid((storage.foldername(name))[1]))
      or owner = auth.uid()
    )
  );
