# Demo script (2 minutes): live dashboard → live website

## Before the interview (10 minutes earlier)

1. Supabase dashboard: the project shows as active (free projects can be paused when idle; press Restore if so).
2. Open two browser windows side by side:
   - **Left:** the website, https://galactus-racing-website.vercel.app/
   - **Right:** the dashboard, https://galactus-racing-website.vercel.app/admin.html, already **signed in**.
3. Dashboard → Settings → **Reset demo data** (all content back to the seed).
4. Scroll the website to the top. Close other tabs. Turn notifications off.
5. Optional: have `docs/backend.md` open in a third tab (architecture diagram).

## The script

| Time | Click | Say |
|---|---|---|
| 0:00 | Nothing yet; both windows visible | "This is our team's site. The pages are built as static HTML, so they're fast and readable by search engines. On top of that, a small live layer listens to Supabase, which is Postgres with Realtime, Auth and Storage." |
| 0:15 | Website: scroll to About (the stats). Dashboard: **Stats** → Edit "35+ Competitions" → 36 → Save | "I change a number in the dashboard. The database broadcasts the change, the page refetches that table and patches only that block. No reload. About one second." |
| 0:35 | Website: scroll to Achievements. Dashboard: **Achievements** → + Add podium finish (P3, any title) → Save | "New items animate in with the same motion as the rest of the page. Items that didn't change keep their place and don't replay." |
| 0:55 | Website: scroll into the Journey trail. Dashboard: **Journey** → + Add chapter → Save | "This section is pinned and scroll-driven. Because its length depends on the content, it gets rebuilt: the animation is torn down, the HTML swapped, and the motion set up again, keeping your scroll position." |
| 1:15 | Website: Invest → fill the enquiry form → Send enquiry | "The other direction: a sponsor sends an enquiry." Point at the dashboard: badge goes up, toast "New enquiry from…". |
| 1:35 | Optional: open Supabase → Authentication → Policies, or the diagram in `docs/backend.md` | "Security lives in the database. The browser only has the public key; Row Level Security lets anyone read content and send an enquiry, but only signed-in admins can write, and nobody else can read enquiries." |
| 1:50 | Dashboard: Settings → Reset demo data | "And one click puts the demo content back. Questions?" |

Short answers if asked:
- *Why refetch the whole table?* Tables are small (≤ 25 rows); it keeps order and deletes always correct.
- *What if Supabase is down?* The site shows the built content and no error; the dashboard shows the error.
- *Why not React?* The public pages are vanilla JS + GSAP; the live layer reuses the build's render functions.
- *Latency?* Measured 0.4–1.1 s for most edits, up to ~1.8 s for a full Cars rebuild.

## Backup plan

**A. Live update doesn't show within ~3 s:** reload the website tab (the change is in the database,
so it shows on load), say "Realtime reconnected", and continue.

**B. Signed out or login fails:** sign in again (it takes 10 s). If Auth is down, switch to C.

**C. No internet, or Supabase unreachable:** run the mock build locally. In PowerShell, in the project folder:

```powershell
$env:VITE_DATA_MODE='mock'; npm run build:admin
```

```powershell
npm run preview
```

Open http://localhost:4173/admin.html (demo login: see `DEMO_LOGIN` in `src/admin/api.mock.js`) and
http://localhost:4173/. The dashboard runs on this browser's localStorage and shows the "Demo mode"
banner; the website shows its built content (no live updates in this mode). Show the dashboard screens,
then explain the live flow with the diagram in `docs/backend.md`.
Afterwards: `Remove-Item Env:VITE_DATA_MODE` and run `npm run build` again before anything else.

**D. Laptop trouble:** the live URL works from any browser; the dashboard needs only the sign-in.

## After the demo

1. Dashboard → Settings → **Reset demo data** (or `select reset_demo();` in the Supabase SQL Editor).
2. Delete the test enquiries: SQL Editor → `delete from enquiries where name = '<test name>';`
   (the dashboard can't delete enquiries, by design).
3. Supabase → Storage → `site-images` → delete any photos uploaded during the demo.
