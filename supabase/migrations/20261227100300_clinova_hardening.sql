-- Endurecimento apontado pelo linter do Supabase.
alter function private.touch_updated_at() set search_path = pg_catalog;
alter function private.guard_consultation() set search_path = pg_catalog;
alter function private.guard_profile() set search_path = public;
alter function private.new_join_code() set search_path = public, extensions;
revoke execute on function public.assign_pending(uuid), public.create_class(uuid, text, text), public.create_institution(text, text, text),
  public.duplicate_case(uuid), public.join_class(text), public.reassign_patient(uuid, uuid), public.request_patient(uuid),
  public.set_simulation_status(uuid, text) from public, anon;
grant execute on function public.assign_pending(uuid), public.create_class(uuid, text, text), public.create_institution(text, text, text),
  public.duplicate_case(uuid), public.join_class(text), public.reassign_patient(uuid, uuid), public.request_patient(uuid),
  public.set_simulation_status(uuid, text) to authenticated;
