-- New rows sent with sort_order -1 go to the end of their list (max + 1), so the dashboard saves a new
-- item in one round trip instead of reading the list first.
create or replace function public.append_sort_order() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.sort_order < 0 then
    execute format('select coalesce(max(sort_order), -1) + 1 from %I.%I', tg_table_schema, tg_table_name) into new.sort_order;
  end if;
  return new;
end $$;
revoke execute on function public.append_sort_order() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['site_settings','stats','cars','car_timeline','journey_chapters','podiums','milestones',
    'achievement_totals','awards','gallery_photos','team_members','sponsors','fundraising','budget_items','packages',
    'contact_links','admins']
  loop
    execute format('create trigger append_sort_order before insert on public.%I for each row execute function public.append_sort_order()', t);
  end loop;
end $$;
