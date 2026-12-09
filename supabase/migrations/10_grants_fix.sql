-- ============================================================================
-- Stage 3.6c: Explicit PostgreSQL Grants for Authenticated Role (RLS remains enforced)
-- ============================================================================

grant usage on schema public to authenticated;
grant usage on schema public to anon;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
grant execute on function public.get_invite_preview(text) to anon;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;

alter default privileges in schema public
  grant usage, select on sequences to authenticated;

alter default privileges in schema public
  grant execute on functions to authenticated;
