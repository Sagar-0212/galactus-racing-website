-- Galactus Racing: content tables, enquiries, admins.
-- Every content table: id (uuid), sort_order, created_at, updated_at (trigger), typed columns.
-- Mapping to the dashboard's field names lives in src/data/tables.js.

create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

-- Shared column block (written out per table, Postgres has no table templates).
create table public.site_settings (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  site_name text not null default '' check (char_length(site_name) <= 120),
  contact_email text not null default '' check (char_length(contact_email) <= 200)
);

create table public.stats (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  n int not null default 0 check (n >= 0),
  suffix text not null default '' check (suffix in ('', '+')),
  label text not null default '' check (char_length(label) <= 120),
  todo boolean not null default false
);

create table public.cars (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 120),
  code text not null default '' check (char_length(code) <= 20),
  season int check (season between 2008 and 2100),
  is_current boolean not null default false,
  tag text not null default '' check (char_length(tag) <= 200),
  description text not null default '' check (char_length(description) <= 2000),
  photo text not null default '' check (char_length(photo) <= 1000),
  photo_alt text not null default '' check (char_length(photo_alt) <= 300),
  photo_size int[],                                   -- [width, height] of the cut-out (teardown maths)
  specs jsonb not null default '[]'::jsonb check (jsonb_typeof(specs) = 'array'),       -- [{k, v}]
  teardown jsonb check (teardown is null or jsonb_typeof(teardown) = 'array')            -- camera stops
);

create table public.car_timeline (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  year text not null check (char_length(year) between 1 and 20),
  name text not null check (char_length(name) between 1 and 120),
  note text not null default '' check (char_length(note) <= 300)
);

create table public.journey_chapters (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  title text not null check (char_length(title) between 1 and 120),
  date_label text not null check (char_length(date_label) between 1 and 40),
  year int not null check (year between 2008 and 2100),
  story text not null default '' check (char_length(story) <= 1000),
  photo text not null default '' check (char_length(photo) <= 1000),
  photo_alt text not null default '' check (char_length(photo_alt) <= 300)
);

create table public.podiums (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  year int not null check (year between 2008 and 2100),
  place text not null check (place in ('P1', 'P2', 'P3')),
  title text not null check (char_length(title) between 1 and 120),
  event text not null default '' check (char_length(event) <= 200),
  detail text not null default '' check (char_length(detail) <= 1000),
  featured boolean not null default false
);

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  year int not null check (year between 2008 and 2100),
  title text not null check (char_length(title) between 1 and 120),
  detail text not null default '' check (char_length(detail) <= 1000)
);

create table public.achievement_totals (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  n int not null default 0 check (n >= 0),
  label text not null check (char_length(label) between 1 and 120),
  todo boolean not null default false
);

create table public.awards (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  title text not null check (char_length(title) between 1 and 200)
);

create table public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  photo text not null default '' check (char_length(photo) <= 1000),
  alt text not null default '' check (char_length(alt) <= 300),
  caption text not null check (char_length(caption) between 1 and 200),
  category text not null default 'race' check (category in ('race', 'workshop', 'team', 'testing')),
  shape text not null default '4/3' check (shape in ('4/5', '1/1', '4/3', '3/2'))
);

create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 120),
  role text not null check (char_length(role) between 1 and 120),
  team_group text not null check (team_group in ('Leadership', 'Chassis', 'Powertrain', 'Suspension', 'Brakes', 'Electrical', 'Manufacturing', 'Business & Marketing')),
  bio text not null default '' check (char_length(bio) <= 500),
  linkedin text not null default '' check (linkedin = '' or linkedin ~ '^https://'),
  photo text not null default '' check (char_length(photo) <= 1000),
  photo_alt text not null default '' check (char_length(photo_alt) <= 300)
);

create table public.sponsors (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 200),
  tier text not null default 'bronze' check (tier in ('title', 'gold', 'silver', 'bronze')),
  logo text not null default '' check (char_length(logo) <= 1000),
  logo_alt text not null default '' check (char_length(logo_alt) <= 300),
  url text not null default '' check (url = '' or url ~ '^https://'),
  active boolean not null default true
);

create table public.fundraising (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  raised bigint not null default 0 check (raised >= 0),
  goal bigint not null default 1 check (goal >= 1),
  todo boolean not null default false,
  brochure text not null default '' check (brochure = '' or brochure ~ '^https://'),
  interest_options text[] not null default '{}'
);

create table public.budget_items (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  label text not null check (char_length(label) between 1 and 120),
  amount bigint not null default 0 check (amount >= 0)
);

create table public.packages (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 60),
  price bigint not null default 0 check (price >= 0),
  plus boolean not null default false,
  featured boolean not null default false,
  perks text[] not null default '{}',
  todo boolean not null default false
);

create table public.contact_links (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  kind text not null check (kind in ('Email', 'Phone', 'Address', 'Instagram', 'LinkedIn', 'YouTube', 'Apply', 'Lead', 'UPI', 'Bank')),
  label text not null default '' check (char_length(label) <= 120),
  value text not null default '' check (char_length(value) <= 500),
  display text not null default '' check (char_length(display) <= 120),
  is_primary boolean not null default false,
  todo boolean not null default false
);

-- Sponsorship enquiries from the public form. Anyone may insert (RLS), only admins read/update.
create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  company text not null default '' check (char_length(company) <= 200),
  email text not null check (char_length(email) <= 200 and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  phone text not null default '' check (char_length(phone) <= 40),
  interest text not null default '' check (char_length(interest) <= 120),
  message text not null check (char_length(btrim(message)) between 1 and 4000),
  status text not null default 'New' check (status in ('New', 'Contacted', 'Closed')),
  is_read boolean not null default false,
  notes text not null default '' check (char_length(notes) <= 4000)
);

-- Dashboard users. user_id links to Supabase Auth once that user exists (filled by trigger, 0002).
create table public.admins (
  id uuid primary key default gen_random_uuid(),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  user_id uuid unique references auth.users (id) on delete set null,
  email text not null unique check (email = lower(email) and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  name text not null check (char_length(name) between 1 and 120),
  role text not null default 'Editor' check (role in ('Owner', 'Editor'))
);

-- updated_at triggers + sort index on every table.
do $$
declare t text;
begin
  foreach t in array array['site_settings','stats','cars','car_timeline','journey_chapters','podiums','milestones',
    'achievement_totals','awards','gallery_photos','team_members','sponsors','fundraising','budget_items','packages',
    'contact_links','enquiries','admins']
  loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
    execute format('create index %I on public.%I (sort_order, created_at)', t || '_sort_idx', t);
  end loop;
end $$;

-- Only one current car: ticking a car unticks the others.
create or replace function public.one_current_car() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.is_current then
    update public.cars set is_current = false where id <> new.id and is_current;
  end if;
  return new;
end $$;
create trigger one_current_car after insert or update of is_current on public.cars
  for each row when (new.is_current) execute function public.one_current_car();
