-- Row Level Security on every table.
-- Content: anyone reads, only admins write. Enquiries: anyone inserts (checked), only admins read/update.

-- True when the signed-in user is listed in public.admins (by user id, or by email until the id is linked).
-- security definer: reads admins without going through admins' own RLS (no recursion).
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admins a
    where a.user_id = (select auth.uid())
       or (a.user_id is null and a.email = lower(coalesce((select auth.jwt()) ->> 'email', '')))
  );
$$;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admins a
    where a.role = 'Owner'
      and (a.user_id = (select auth.uid())
        or (a.user_id is null and a.email = lower(coalesce((select auth.jwt()) ->> 'email', ''))))
  );
$$;

revoke all on function public.is_admin() from public;
revoke all on function public.is_owner() from public;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_owner() to anon, authenticated;

-- Link admins.user_id when the matching Auth user is created (sign-ups are off; the owner creates users).
create or replace function public.link_admin_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.admins set user_id = new.id where user_id is null and email = lower(new.email);
  return new;
end $$;
create trigger link_admin_user after insert on auth.users for each row execute function public.link_admin_user();

-- Content tables
do $$
declare t text;
begin
  foreach t in array array['site_settings','stats','cars','car_timeline','journey_chapters','podiums','milestones',
    'achievement_totals','awards','gallery_photos','team_members','sponsors','fundraising','budget_items','packages',
    'contact_links']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Anyone can read" on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy "Admins can insert" on public.%I for insert to authenticated with check ((select public.is_admin()))', t);
    execute format('create policy "Admins can update" on public.%I for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
    execute format('create policy "Admins can delete" on public.%I for delete to authenticated using ((select public.is_admin()))', t);
  end loop;
end $$;

-- Enquiries
alter table public.enquiries enable row level security;
create policy "Anyone can send an enquiry" on public.enquiries for insert to anon, authenticated
  with check (status = 'New' and is_read = false and notes = '' and sort_order = 0);
create policy "Admins can read enquiries" on public.enquiries for select to authenticated using ((select public.is_admin()));
create policy "Admins can update enquiries" on public.enquiries for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
-- No delete policy: enquiries are never deleted from the browser.

-- Admins
alter table public.admins enable row level security;
create policy "Admins can read admins" on public.admins for select to authenticated using ((select public.is_admin()));
create policy "Owners can add admins" on public.admins for insert to authenticated with check ((select public.is_owner()));
create policy "Owners can update admins" on public.admins for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));
create policy "Owners can remove admins" on public.admins for delete to authenticated using ((select public.is_owner()));
