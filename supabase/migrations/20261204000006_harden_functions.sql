-- Security advisor fixes: helper functions are not callable through the REST API.
-- is_admin()/is_owner() move to a schema the API doesn't expose (policies keep working: they reference
-- the function itself, not its name). The auth trigger function can't be called directly at all.
create schema if not exists private;
grant usage on schema private to anon, authenticated;

alter function public.is_admin() set schema private;
alter function public.is_owner() set schema private;
grant execute on function private.is_admin() to anon, authenticated;
grant execute on function private.is_owner() to anon, authenticated;

revoke execute on function public.link_admin_user() from public, anon, authenticated;

-- reset_demo() stays callable by signed-in users on purpose (the dashboard's Reset button);
-- it refuses anyone who is not an admin.
create or replace function public.reset_demo() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Only admins can reset the content.' using errcode = '42501'; end if;
  -- delete (not truncate) so Realtime tells open pages about it.
  delete from public.site_settings where true;
  delete from public.stats where true;
  delete from public.cars where true;
  delete from public.car_timeline where true;
  delete from public.journey_chapters where true;
  delete from public.podiums where true;
  delete from public.milestones where true;
  delete from public.achievement_totals where true;
  delete from public.awards where true;
  delete from public.gallery_photos where true;
  delete from public.team_members where true;
  delete from public.sponsors where true;
  delete from public.fundraising where true;
  delete from public.budget_items where true;
  delete from public.packages where true;
  delete from public.contact_links where true;
  perform public.seed_content();
end $$;
revoke all on function public.reset_demo() from public, anon;
grant execute on function public.reset_demo() to authenticated;
