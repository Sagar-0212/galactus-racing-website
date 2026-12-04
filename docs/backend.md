# Backend: Supabase + live updates

How the Galactus Racing site gets its content, how the dashboard changes it, and how an open page
updates itself within about a second without a reload. Plan and test log: `docs/backend-plan.md`.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    SITE["Public site<br/>index.html, team.html<br/>(built HTML + src/live/)"]
    ADMIN["Dashboard<br/>admin.html<br/>(src/admin/api.supabase.js)"]
  end
  subgraph Supabase["Supabase (ap-south-1, free plan)"]
    REST["PostgREST<br/>(REST API)"]
    RT["Realtime"]
    ST["Storage<br/>bucket site-images"]
    AUTH["Auth<br/>(email + password)"]
    DB[("Postgres<br/>+ Row Level Security")]
  end
  ADMIN -- "sign in" --> AUTH
  ADMIN -- "insert / update / delete (JWT)" --> REST
  ADMIN -- "upload WebP" --> ST
  SITE -- "select (anon key)" --> REST
  SITE -- "insert enquiry (anon key)" --> REST
  REST --> DB
  DB -- "WAL (change log)" --> RT
  RT -- "row changed" --> SITE
  RT -- "new enquiry" --> ADMIN
  SITE -- "images" --> ST
```

Vercel serves the static build (`npm run build:admin`, output `dist`). There is no server of our own:
the browser talks to Supabase directly, and the database decides what each request may do.

## Code map

| Path | What it does |
|---|---|
| `supabase/migrations/` | Schema (0001), RLS (0002), storage bucket (0003), Realtime publication (0004), seed + `reorder_rows` + `reset_demo` (0005), function hardening (0006), append sort order (0007) |
| `src/lib/supabase.js` | Env vars (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_DATA_MODE`) and a lazy anonymous client for the public pages |
| `src/data/tables.js` | One map for both sides: dashboard type → table, columns, camelCase ↔ snake_case (`current ↔ is_current`, `group ↔ team_group`, `read ↔ is_read`…) |
| `src/data/hash.js` | Content hash (FNV) of normalised data, used to skip patches when nothing changed |
| `src/admin/api.js` | Picks `api.supabase.js` (default) or `api.mock.js` (localStorage demo). Same function list in both |
| `src/live/sync.js` | Public side: first fetch (3 s limit), Realtime subscription, one refetch per burst of changes |
| `src/live/home-live.js`, `team-live.js` | Turn fresh rows into section patches on the home and team pages |
| `src/render/runtime.js` | The few renderers the main bundle needs at runtime (gallery grid, spec table), split out to keep first-load JS small |
| `src/api/enquiries.js`, `src/live/send-enquiry.js` | Enquiry form → insert (lazy-loaded on first send) |

## Tables

Every table also has `id uuid`, `sort_order int`, `created_at`, `updated_at` (trigger-maintained).
Lengths and enums are CHECK constraints, so bad data is refused by the database, not only the form.

| Table | Columns | Shown on |
|---|---|---|
| `site_settings` (1 row) | site_name, contact_email | footer © line, team page |
| `stats` | n, suffix, label, todo | About stats |
| `cars` | name, code, season, is_current, tag, description, photo, photo_alt, photo_size int[], specs jsonb, teardown jsonb | hero spec strip, Cars teardown, previous cars, spec sheet |
| `car_timeline` | year, name, note | Cars evolution row |
| `journey_chapters` | title, date_label, year, story, photo, photo_alt | Journey trail |
| `podiums` | year, place (P1–P3), title, event, detail, featured | Achievements starting grid |
| `milestones` | year, title, detail | Achievements |
| `achievement_totals` | n, label, todo | Achievements totals |
| `awards` | title | Achievements award tags |
| `gallery_photos` | photo, alt, caption, category, shape | Gallery + lightbox |
| `team_members` | name, role, team_group, bio, linkedin, photo, photo_alt | team page |
| `sponsors` | name, tier, logo, logo_alt, url, active | Sponsors |
| `fundraising` (1 row) | raised, goal, todo, brochure, interest_options text[] | Invest ₹ bar, enquiry select |
| `budget_items` | label, amount | Invest budget bars |
| `packages` | name, price, plus, featured, perks text[], todo | Invest packages |
| `contact_links` | kind, label, value, display, is_primary, todo | Contact, footer, Invest support box, Apply button |
| `enquiries` | name, company, email, phone, interest, message, status, is_read, notes | dashboard inbox only |
| `admins` | user_id → auth.users, email, name, role (Owner/Editor) | dashboard Settings |

`specs` and `teardown` are jsonb because they are nested camera/spec data that is always read and
written as one piece.

## Security (Row Level Security, in plain English)

The browser only ever has the **publishable (anon) key**. It is public by design; RLS decides what it can do.

- **Content tables:** anyone can read. Only a signed-in user listed in `admins` can add, change or delete
  (`is_admin()`: a security-definer function that looks the user up by id, or by email until the id is linked).
- **Enquiries:** anyone can send one, but only as a fresh enquiry (status New, unread, no notes). Nobody
  but an admin can read or update them. There is no delete policy at all.
- **Admins:** admins can see the list; only an Owner can add, change or remove admins.
- **Storage (`site-images`):** public read (it serves the site's images); upload/replace/delete only for
  admins. 5 MB limit, images only (WebP, JPEG, PNG, AVIF). The dashboard resizes to 1600 px WebP first.
- **Sign-ups are off.** Admin accounts are created in the Supabase dashboard.
- Checked with 11 curl requests using the anon key (Part A): writes, enquiry reads and uploads were all refused.

## Live updates: data flow

1. **Dashboard write.** The admin saves a form; `api.supabase.js` sends an insert/update/delete to PostgREST
   with the admin's JWT. RLS checks `is_admin()`.
2. **WAL → Realtime.** Postgres writes the change to its log (WAL). The `supabase_realtime` publication
   includes every content table, so Realtime broadcasts "a row in table X changed".
3. **Site refetch.** Each open page has one Realtime channel. On an event it waits 120 ms (a reorder
   changes several rows in one go; they share one fetch), then selects that whole table again.
   Refetching the table, rather than applying the single row, keeps ordering and deletes simple and correct.
4. **Hash check.** The rows become the same data shape the build used. If the content hash equals what
   is on the page, nothing happens.
5. **Section patch.** The section's HTML is rendered with the **same render functions as the build**
   and patched in:
   - Lists (stats, podiums, budget, sponsors, team cards…) are keyed by each item's HTML. Unchanged items
     keep their DOM node (so they don't replay their animation); new or edited items animate in with
     the existing helpers (reveal, number rolls, starting grid, award tags, ₹ roll).
   - Pinned sections (Cars, Journey) are rebuilt: their GSAP context is reverted, the HTML swapped,
     the motion set up again, then `ScrollTrigger.refresh()`.
   - If the changed section is above what the visitor is looking at, the scroll position is corrected
     by the height change, so the page doesn't jump.
6. **Catch-up.** After a lost connection, and when the tab becomes visible again, every table is refetched.

Enquiries go the other way: the site inserts, and the dashboard's own Realtime subscription updates the
inbox, the badge and an announcement.

Measured click → visible on the other browser: mostly **0.4–1.1 s**, up to about 1.8 s for a full
Cars rebuild or a sponsor with a logo (numbers per screen in `docs/backend-plan.md`).

## Why Supabase

- **Postgres + RLS:** the security rules live in the database, next to the data. A bug in the dashboard
  can't give the public write access.
- **Realtime built in:** live updates need no server of our own; Postgres's change log drives it.
- **Auth and Storage in the same project:** one login and one bucket, governed by the same `is_admin()`.
- **No server to run:** the site stays a static Vercel deploy. Free tier is enough for a student team.
- Plain SQL migrations in the repo, so the schema is reviewable and repeatable.

## Trade-offs

- **Build-time HTML stays the base layer.** Pages are built from `src/data/*.json`, so search engines and
  visitors on slow networks get full content with no backend call. The live layer only patches what
  differs. Cost: the JSON and the database can drift; until the next build, the first paint may show
  older content for a moment before the patch.
- **Supabase JS loads late.** It is fetched after the start lights, on idle, so first-load JS stays
  about 78.5 KB gz (75.3 before the backend). Cost: on a very slow connection the live data arrives later.
- **Whole-table refetch per change** is simple and always correct for small tables (≤ 25 rows here).
  It would need row-level patching for large tables.
- **Content-hash patching** avoids needless DOM work and replayed animations. Cost: an edit that changes
  an item's HTML re-creates that item (it animates in again), which is intended here.
- **Errors are silent on the public site.** If Supabase is down or slow (> 3 s), visitors see the built
  content and no error. The dashboard does show errors.
- **Pinned sections are rebuilt, not patched**, because their scroll lengths depend on content.

## Running it

- `.env.local` (not committed; copy `.env.example`): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`,
  `VITE_DATA_MODE=supabase`. The same three are set in Vercel → Settings → Environment Variables.
- Offline / backup: `VITE_DATA_MODE=mock` → dashboard on localStorage with the demo banner, public site
  on its built content only.
- Reset the content to the seed: dashboard Settings → **Reset demo data** (`reset_demo()`), or
  `select reset_demo();` in the SQL Editor. Enquiries are left alone; uploaded files stay in Storage
  (delete them in Supabase → Storage → site-images).
- Debug: add `?livelog` to a public page URL; `window.__live` then lists every patch the live layer made.
