# Supabase backend + live updates for Galactus Racing (interview demo, Monday)

## Context
The dashboard (`admin.html`, `src/admin/`) runs on a localStorage mock (`src/admin/api.js`), and the public site shows content that is baked into the HTML at build time from `src/data/*.json`. For a technical interview on Monday, edits made in the dashboard must show up on the **open** live site within about 2 seconds without a reload, and enquiries sent from the site must appear live in the dashboard inbox. Backend: Supabase (Postgres, Auth, Storage, Realtime). The design, layout and animations stay frozen. The only visual change is removing the "Demo mode" banner when running on Supabase (the login screen has no demo-login hint today, so there's nothing else to remove).

What exploration showed:
- `src/admin/api.js` is already the only data layer. `main.js`, `form.js` and `schema.js` call `login/logout/session/list/get/create/update/remove/reorder/uploadImage/enquiries.*/resetDemo`. `session()` is called **synchronously** (`main.js:141, 614`).
- Dashboard types: cars, evolution (car timeline), team, gallery, journey, podiums, milestones, totals, awards, sponsors, fundraising (single), budget, packages, stats, contact, settings (single), admins, enquiries. Static only, never edited: subteams, sponsor tiers/marquee/benefits, site.json.
- Public render: `src/render/home.js` and `team.js` are pure `data → HTML` functions run by `vite.config.js`. The gallery is already re-rendered at runtime (`renderGallery` + `motion.refreshGallery`). Every motion helper skips elements that have `data-done` (`core.js reveal`, `rolls`, `startingGrid`, `awardTags`, `investRaised`…), and the elements are visible in CSS by default. That means new DOM nodes can be animated in with the existing helpers, and nodes we keep don't replay their animation.
- Pinned sections: Journey has its own `gsap.matchMedia` in `initJourney` (no destroy today). The Cars teardown, rail pin and evo animations are steps inside the main `mm.add` in `motion/index.js`. The sector-label triggers are attached to the `<section>` elements, so they survive if those elements are kept.
- `vercel.json` already builds with `npm run build:admin` (live demo), so the dashboard is on the live URL.
- First-load JS today: main 16K, menu 4K, map 184K (shared chunk). This is the baseline for the before/after check.

## Step 0: setup (first thing after approval)
1. Run `claude mcp add --scope project --transport http supabase "https://mcp.supabase.com/mcp"` (this writes `.mcp.json`, which holds no secret; it gets committed).
2. Tell you exactly: restart the session, then `/mcp` → supabase → Authenticate, sign in on supabase.com, and allow access.
3. After the restart, via the MCP: `list_organizations` → `get_cost` (free, $0) → `confirm_cost` → `create_project` (name `galactus-racing`, region `ap-south-1`, free plan) → wait until it is ACTIVE → `get_project_url` + `get_publishable_keys` → write `.env.local` (gitignored).
4. If the MCP doesn't connect, I give you the migration files to paste into the SQL Editor and wait for you.

## 1. Database: `supabase/migrations/*.sql` (applied with MCP `apply_migration`, committed)
- `0001_schema.sql`: tables with `id uuid pk default gen_random_uuid()`, `sort_order int`, `created_at`, `updated_at` plus a shared `set_updated_at()` trigger. Typed columns and CHECK constraints (enums and lengths):
  - `site_settings` (single row): site_name, contact_email
  - `stats`: n int, suffix, label, todo bool
  - `cars`: name, code, season int, is_current bool, tag, description, photo, photo_alt, photo_size int[], **specs jsonb**, **teardown jsonb** (nested camera data, a real fit for jsonb). A trigger unticks every other car when a car is set current.
  - `car_timeline`: year text, name, note (the dashboard's "Car timeline"; needed for Cars + timeline)
  - `journey_chapters`: title, date_label, year int, story, photo, photo_alt
  - `podiums`: year, place (P1/P2/P3), title, event, detail, featured · `milestones`: year, title, detail · `achievement_totals`: n, label, todo · `awards`: title
  - `gallery_photos`: photo, alt, caption, category (race/workshop/team/testing), shape (4/5, 1/1, 4/3, 3/2)
  - `team_members`: name, role, team_group (Leadership + 7 sub-teams), bio, linkedin, photo, photo_alt
  - `sponsors`: name, tier, logo, logo_alt, url, active · `fundraising` (single row): raised, goal bigint, todo, brochure, interest_options text[] · `budget_items`: label, amount · `packages`: name, price, plus, featured, perks text[], todo
  - `contact_links`: kind (Email…Bank), label, value, display, is_primary, todo
  - `enquiries`: name, company, email, phone, interest, message, status (New/Contacted/Closed), is_read, notes, created_at. Length checks: name ≤ 120, email ≤ 200 and email-shaped, message 1–4000, etc.
  - `admins`: user_id uuid unique **references auth.users** (nullable until that user exists), email unique, name, role (Owner/Editor)
- `0002_security.sql`:
  - `is_admin()` (security definer, stable): true when an admins row matches `auth.uid()`, or matches the JWT email while user_id is still empty. A trigger on `auth.users` insert fills `admins.user_id` by email.
  - RLS on **every** table:
    - Content tables: `select` for anon and authenticated; `insert/update/delete` only `using/with check (is_admin())`.
    - `enquiries`: anon/authenticated `insert` with check `status='New' and not is_read and notes=''`, required fields and lengths checked by constraints; `select/update` admin only; no delete policy.
    - `admins`: select for admins; writes only for role Owner.
- `0003_storage.sql`: bucket `site-images` (public = true, `file_size_limit` 5 MB, `allowed_mime_types` image/webp, jpeg, png, avif). Policies on `storage.objects`: insert/update/delete only `bucket_id='site-images' and is_admin()`. Public read comes from the public bucket, with no list policy for anon.
- `0004_realtime.sql`: `alter publication supabase_realtime add table …` for every content table plus enquiries.
- `0005_seed.sql`: `seed_content()` (generated from `src/data/*.json` by `scripts/gen-seed.mjs`, keeping every `[TODO]` text), `reorder_rows(tbl text, ids uuid[])` (whitelisted table names, security invoker so RLS applies), and `reset_demo()` (admin only: truncate the content tables, then `seed_content()`; enquiries are left alone). The migration calls `seed_content()` once.
- After applying: MCP `get_advisors` (security) must show no RLS warnings.

## 2. You do (click by click, when we get there)
- **Sign-ups off:** Supabase dashboard → Authentication → Sign In / Providers → turn off "Allow new users to sign up" → Save.
- **Admin user:** Authentication → Users → Add user → Create new user → your email + a password → tick "Auto Confirm User" → Create. Then I add the admins row (Owner) with MCP `execute_sql`. Your email stays out of the repo.
- **Vercel:** Project → Settings → Environment Variables → add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (the publishable key) and `VITE_DATA_MODE=supabase` for Production and Preview → then Deployments → ⋯ → Redeploy.
- **Sign-in for tests:** I'm not allowed to type your admin password. When a test needs the dashboard signed in (preview and live), I'll ask you to sign in once in the test browser window. The session persists after that.

## 3. Dashboard
- Move the current `src/admin/api.js` → `src/admin/api.mock.js` unchanged. Add `src/admin/api.supabase.js` with the **same functions**. The new `src/admin/api.js` picks one by `import.meta.env.VITE_DATA_MODE` (default `supabase`; mock when it is `mock` or when the env vars are missing). It also exports `ready` (a promise) and `DEMO`.
- Shared mapping `src/data/tables.js`: dashboard type → table + camelCase↔snake_case mapper (e.g. `current↔is_current`, `group↔team_group`, `receivedAt↔created_at`, `read↔is_read`). The admin API and the public live layer both use it, so there is one source of truth.
- Supabase API details:
  - `login`: `signInWithPassword`, then checks the admins row. A non-admin is signed out with "This account isn't an admin."
  - `session()`: sync, from a cache filled by `getSession` + `onAuthStateChange`.
  - `list`: ordered by sort_order, then created_at.
  - `create(…,{at})`: inserts with the given id (Undo restores the same id), then `reorder_rows`.
  - `remove`: returns `{item, index}`.
  - `uploadImage`: `prepareImage` already resizes to WebP; uploads to `site-images/<type>/<uuid>.webp` and returns the public URL.
  - `enquiries.list/setStatus/setRead` plus a new `enquiries.subscribe(cb)` (Realtime INSERT/UPDATE; a no-op in mock).
  - `resetDemo` → `rpc('reset_demo')`.
- `main.js` logic-only edits:
  - Boot waits for `api.ready`.
  - Banner only `if (api.DEMO)`.
  - After `renderShell`, subscribe to enquiries: refresh the badge count, re-render the inbox when it is open (keep the filter and focus), and `announce()` the new enquiry.
  - The Reset button text and confirm body stay the same; in Supabase mode it resets the database content.
- `admin.html` comment updated. The Settings → Admin users note stays as it is (design freeze).

## 4. Public website: live layer (`src/live/`)
- **Loading:** after `motion.start()` resolves (start lights and intro done), on `requestIdleCallback`, `import('./live/home-live.js')`. That chunk statically imports `@supabase/supabase-js`, so nothing is added to first-load JS. It is skipped when `VITE_DATA_MODE=mock` or the env vars are missing.
- **Initial sync:** fetch all tables in parallel with a 3 s `Promise.race` timeout. On timeout or any error the built HTML stays as it is, nothing is logged as an error, and nothing is shown to visitors. Each built section carries `data-live-hash` (an FNV hash of its normalized data, ids/timestamps stripped, added by the render functions). A section is patched only when the fetched data hashes differently.
- **Realtime:** one channel, `postgres_changes` `*` on every content table. On an event: debounce 200 ms per table → re-select that table → rebuild the page data object (same shape as `loadData()`) → patch the affected section(s). It also resyncs on reconnect and on `visibilitychange` → visible. Expected latency: about 0.3–0.8 s.
- **Patching without replaying the page:** render functions get small per-item renderers (pure refactor, same HTML) plus a `data-key` = hash of the item's content. `patchList(container, newHtml)`:
  - Keeps old nodes whose key is unchanged (their `data-done` stays, so they don't animate).
  - Moves reordered nodes.
  - Removes deleted ones.
  - Inserts new or edited ones and animates them with the existing helpers: `reveal()`, `rolls`/`counts` for numbers, `startingGrid` for podiums, the award-tag tween, `investRaised` for ₹ and bars.
  - When the patched region sits above the viewport, it compensates the scroll by the height change (no visible jump).
  - Then `ScrollTrigger.refresh()` + `lenis.resize()`, debounced.
- Per section:
  - Hero spec strip ← current car.
  - About stats; Achievements (podiums, milestones, totals, awards).
  - Gallery: `galleryData` becomes mutable, `renderGallery` reused, unchanged figures pre-marked `data-done`, "All" count, the lightbox closes if its item went away.
  - Sponsors tiers; Invest (₹ roll, budget bars, packages, interest `<select>` options with the current choice kept, the support aside from contact); Contact grid + footer (email/phone/socials, copy-email; `initMaps` re-bound); footer © line ← `site_name`.
  - Click handlers for `data-choose`, `data-specs` and `data-copy-email` move to event delegation in `home.js`, so re-rendered buttons keep working.
- **Pinned sections:**
  - Journey (chapters change gates, count and height): `initJourney` returns `destroy()` (its `mm.revert()`). Patch = destroy → replace the section's inner HTML (the `<section>` element is kept, so sector labels stay valid) → `initJourney` → refresh.
  - Cars (current car, teardown, previous cars, timeline, spec sheet data): the teardown/carsPin/evoIn/teardownCards steps move into their own `gsap.context` inside the mm callback, with a `motion.rebuildCars()` that reverts it, re-renders the inner HTML and runs them again → refresh. `carsData` in `home.js` becomes mutable for the spec sheet.
- **Team page** (`src/live/team-live.js`, same loader): `team_members` → leadership grid, sub-team intros ("n members"), member cards (current tab kept, flip ids by member id), crew count; `contact_links` → footer + the Apply button URL. New cards use the existing `data-card` rise-in.
- **Enquiry form:** `submitEnquiry()` in `src/api/enquiries.js` lazy-loads the client and inserts (no `.select()`, because anon can't read enquiries). Mock mode keeps the simulation.

## 5. Order of work
- **Part A:**
  - Step 0, all migrations + seed (the full schema at once is cheap and lets the generic dashboard API work on every screen).
  - Dashboard Supabase API.
  - Live gallery (home), live team (team.html), enquiry insert + live inbox.
  - Then: build and test on preview → commit → push → you set the Vercel env vars → redeploy → test on the live URL.
- **Part B:**
  - Live patching for every other section (hero strip, stats, journey, cars + timeline, achievements, sponsors, fundraising/budget/packages, contact/settings).
  - Then: test → commit → push → redeploy → full matrix on the live URL.
  - Then: docs.
- Commits use your git identity only, with **no Co-Authored-By line** (your instruction overrides the default). `.env.local` is never committed; `.env.example` is committed.

## 6. Verification (60 s Playwright caps, preview :4173 only, never the dev server)
- Baseline before touching code: `npm run build`, record the gzip size of first-load JS and the hero LCP. Recheck after each part: first-load JS must be unchanged, and the supabase chunk must load only after the start lights (network waterfall).
- **Two browsers:** A = Playwright (dashboard), B = Chrome DevTools MCP (public site), so they are separate profiles. For each screen and each action (Add, Edit/Save, Delete, Undo, Reorder ↑↓ and drag, photo Choose/Replace/Remove, Mark as correct, Search, Reset): act in A, then poll B's DOM with a timestamp and confirm the change shows up in ≤ 2 s without a reload (check that `performance.navigation` / the page id is unchanged). Check sector labels and pinned Cars/Journey positions after the change (scroll in steps, screenshots at 1440 and 390).
- Enquiry: submit in B, and it appears in A's inbox with the badge count +1 without a reload.
- **Security (must fail):** curl with the publishable key: anon insert into gallery_photos → 401/42501; anon select enquiries → `[]` (RLS hides the rows); storage upload without a session → 403; MIME/size limit → rejected.
- Mock mode: `VITE_DATA_MODE=mock npm run build:admin` + preview → the dashboard works on localStorage, the banner shows, and the public site uses the built content.
- Console clean on every page, also when Supabase is unreachable (simulated with a wrong URL build).
- Final report: a pass/fail table (rows = 12 screens, columns = actions), once for the preview and once for the live Vercel URL. Every fail gets fixed before I report.

## 7. Interview prep
- `docs/backend.md`: Mermaid architecture diagram (browser → PostgREST/Realtime/Storage/Auth → Postgres + RLS), the table list with columns, the RLS rules in plain English, the realtime data flow (dashboard write → WAL → Realtime → site refetch → section patch), why Supabase (Postgres + RLS = security in the database, Realtime built in, no server to run, free tier), and the trade-offs (content-hash patching, build-time HTML as the SEO/fallback layer).
- `docs/demo-script.md`: a 2-minute script (what to click, what to say) plus the backup plan (mock mode, run locally).
- Reset after the interview: the dashboard Settings → "Reset demo data" (calls `reset_demo()`), or `select reset_demo();` in the SQL Editor; delete test enquiries; clean the storage bucket.
- CLAUDE.md: update the paths table (`supabase/`, `src/live/`, `src/data/tables.js`, api.mock/api.supabase).

## Critical files
`src/admin/api.js` (→ api.mock.js, api.supabase.js), `src/admin/main.js` (boot, banner, enquiry subscribe), `src/data/tables.js` (new), `src/render/home.js` + `team.js` + `ui.js` (per-item renderers, data-key, data-live-hash), `src/home.js`, `src/team.js` (mutable data, delegation, live loader), `src/motion/index.js` + `journey.js` (cars context, journey destroy), `src/live/*` (new), `src/api/enquiries.js`, `supabase/migrations/*`, `scripts/gen-seed.mjs`, `.env.example`, `docs/backend.md`, `docs/demo-script.md`.

## Progress log
- Step 0.1 done: `.mcp.json` added (Supabase MCP, project scope).
- Baseline first-load JS on the home page (before any backend code, `npm run build`): main 17,307 B (6,642 gz) + menu 1,808 B (870 gz) + map chunk 184,979 B (67,807 gz) = **75.3 KB gz**. Flip (9.2 KB gz) loads on first use only.
- Priority: Part A must be finished, deployed and tested on the live URL before Part B starts. If time or usage runs short, stop after Part A and report.
- Commits: the user's git identity only, no Co-Authored-By lines.
- Part A built (2026-12-04): Supabase project `rmohetxtuckuhlmbehrm` (ap-south-1, free), migrations 0001–0007 applied, admin row added (Owner). Dashboard on Supabase (`api.js` switch → `api.supabase.js` / `api.mock.js`), live gallery (home), live team (team.html), enquiry insert + live inbox.
- Part A tests on preview (A = Playwright dashboard, B = built-in browser site, same page load throughout):
  gallery add with photo 1218 ms, edit 760, delete 683, Undo 832, reorder ↑ OK; team add 956 ms (one request after 0007), edit 681, reorder 873, delete 815, Undo 840; enquiry from site → inbox 626 ms, badge 0→1, toast. Security: 11 curl checks with the anon key all refused as expected. Mock mode: banner + localStorage dashboard OK, site uses built content.
- First-load JS after Part A (`npm run build`): main 6.72 + menu 0.85 + shared 68.81 + hash 0.95 = **77.3 KB gz** (+2.0 KB; supabase-js 57 KB gz loads only after the start lights).
- Known, not from this work: 2 × "GSAP target not found" warnings on the home page (also on the old deployed build).
- Test photo `site-images/uploads/2026-12/ee95bef6-….webp` is left in Storage (SQL can't delete storage files; remove it in Supabase → Storage).
- Part A deployed (fb7f096, Vercel auto-deploy from main confirmed) and tested on https://galactus-racing-website.vercel.app (same page load throughout):
  team add 1619 ms, edit 1073, reorder 1020, delete 1117, Undo ✓; gallery add with photo upload 1193 ms (image served from the bucket), edit 739, reorder 949, delete 1155, Undo 701; enquiry → inbox 821 ms, badge 0→1. Dashboard console clean; no "Demo mode" banner in Supabase mode.
  The GSAP warnings show on page load only (more with a #hash in the URL); none from live updates.
- Two test photos are left in Supabase → Storage → site-images/uploads/2026-12/ (delete them there). Test rows removed.
- **Part A complete. Part B waits for the user's go.**
- Part B built (25fc859, 2c36d62): live patching for the hero spec strip, About stats, Cars + timeline (pinned rebuild), Journey (pinned rebuild), Achievements (podiums, milestones, totals, awards), Sponsors, Fundraising/budget/packages + interest select, Contact & Links (+ Invest support box, team page footer and Apply button), Settings (site name). One refetch per burst of Realtime events (drag reorder 1955 → 1084 ms). The view holds still when a section above the screen changes height. GSAP "target not found" warnings fixed (empty line group in the headline split); console clean on plain loads and with #achievements, #journey, #contact, #invest, #sponsors.
- Part B tests on preview (A = DevTools Chrome dashboard, B = built-in browser site, same page load throughout), click → visible in ms:
  stats edit 624, mark-correct 837, add 772, ↑ 893, delete 1099, Undo 761, drag 1084; podium add 1063, edit 409, delete 681, Undo 549; milestone delete 815; totals unmark 366; award revert 415; hero strip (car spec) 1648; timeline add 843, edit 814, ↑ 908, delete 673, Undo 1820; journey add 1173, edit 860, ↑ 971, delete 811, Undo 726 (scroll Δ 0.8 px); sponsor add with logo 1132, edit 653, hide 955, show 665, delete 816, Undo 847; raised ₹ 1209, interest options 675 (visitor's choice kept), budget add 648, edit 628, ↑ 695, delete 511, Undo 860, package mark-correct 460, ↑ 518; contact email 461, Instagram 406, support box 860; site name 713; team add 1317, edit 697, delete 573, Undo 453, Apply URL 560, footer email 513; gallery edit 985; enquiry → inbox 868; Reset demo data OK. Mobile 375: rail and card layouts rebuild, view held.
- First-load JS after Part B: main 6.76 + menu 0.85 + shared 68.97 + hash 1.88 = **78.5 KB gz**.
- Part B tested on https://galactus-racing-website.vercel.app (same page load throughout), click → visible in ms:
  stats edit 529, add 910, ↑ 825, delete 960, Undo 509, revert 941; podium add 2595 (first write of the run), delete 922; timeline add 910, ↑ 931, delete 1042; journey add ✓, delete 906; sponsor add with logo 1785, hide 1445, show 1676, delete 1737; raised ₹ 518, revert 861; contact email 499, revert 784; site name 1025, revert 1653; gallery edit 1490, revert 1207; team edit 634, revert 1100; team page footer email 924, revert 622; enquiry → inbox 1891, badge 0→1, toast. Dashboard Home counts OK. Consoles clean (site with #achievements/#journey/#contact/#sponsors, dashboard).
- After the tests: all 16 content types in the database equal the seed JSON (compared with `canon`), enquiries 0. Test files left in Supabase → Storage → site-images/uploads/2026-12/ (3 × .webp; delete them there).
- **Part B complete.** Docs: `docs/backend.md`, `docs/demo-script.md`.
