# Galactus Racing website — rules for Claude Code

Claude Code reads this file on every turn. Keep it in the project root.

## What this project is
Website for **Galactus Racing**, the Baja SAE team of Rajarambapu Institute of Technology (RIT), Rajaramnagar, Islampur. Founded 2008. Races SAE BAJA, MEGA ATV and the ATV Championship. Tagline: **"Freedom for failure."**
Goal, in order: 1) win sponsors (Invest in Us), 2) recruit students (Join), 3) show the cars and results.
Visitors: company sponsors on laptops, students on mid-range Android phones, judges, alumni.

## What's in the folder (converted to Vite, Prompt 2)
| Path | What it is |
|---|---|
| `index.html` | **Home page.** 10 sections: hero (pinned), about, journey, cars (pinned horizontal), achievements, gallery + lightbox, sponsors, invest (packages + enquiry form), contact, footer. Body is `<!-- @render … -->` markers filled at build time |
| `team.html` | Team page (Prompt 7): intro (headline line masks, red line last, wedge wipe), leadership (duotone portraits → colour on hover, name underline), sub-team **tabs** (one ARIA tabpanel, arrow/Home/End keys, GSAP Flip switch in `src/motion/team.js`, sideways-scrolling row on phones), recruitment (Apply → `contact.json` "Apply" URL, else `#contact`) |
| `404.html` | 404 page (Prompt 8), root-absolute links, `noindex`. Vercel serves it for unknown URLs |
| `src/data/site.json` | Site URL (**placeholder `galactus-racing-website.vercel.app` until the real domain is known**). Feeds canonical + Open Graph/Twitter tags (`%SITE_URL%` in the HTML), and `sitemap.xml` + `robots.txt`, which the build generates |
| `admin.html` | Admin dashboard (vanilla JS, `src/admin/`, `src/styles/admin.css`). Vercel builds with `npm run build:admin`, so it is on the live URL; plain `npm run build` leaves it out. `api.js` = the only data layer: picks `api.supabase.js` (default) or `api.mock.js` (`VITE_DATA_MODE=mock` or env vars missing: seeded from `src/data/*.json`, saved in localStorage, "Demo mode" banner). Same function list in both, `schema.js` = screens + form fields, `form.js` = form engine, `image.js` = in-browser resize to 1600px WebP, `main.js` = shell/routes/screens. Mock demo login lives in `api.mock.js`. Old Claude Design version: `archive/admin-claude-design/` |
| `src/data/*.json` | **All content** (stats, cars, evolution, journey, achievements, gallery, team, subteams, sponsors, packages, fundraising, contact). Unverified facts carry `[TODO]` |
| `supabase/migrations/` | Supabase schema, RLS, storage bucket, Realtime publication, seed + `reorder_rows` + `reset_demo()`. Project `rmohetxtuckuhlmbehrm`. How it all works: `docs/backend.md`; demo: `docs/demo-script.md`; plan + test log: `docs/backend-plan.md` |
| `src/lib/supabase.js`, `src/data/tables.js`, `src/data/hash.js` | Env vars + lazy anon client; dashboard type ↔ table/column mapping (used by admin and site); content hash (FNV) that skips no-op patches |
| `src/live/` | Live layer for the public pages (lazy, after the start lights): `sync.js` (first fetch, Realtime, one refetch per burst), `home-live.js` (patches every home section; Cars/Journey via `motion.rebuildCars/rebuildJourney`), `team-live.js`, `send-enquiry.js`. Add `?livelog` to a URL → `window.__live` lists the patches |
| `src/render/*.js` | Turns the JSON into HTML. `ui.js` = design-system components (Button, Card, Headline…), `layout.js` = header/menu/footer, `home.js`, `team.js`. Run at build time by the plugin in `vite.config.js`, and again at runtime by the live layer. `runtime.js` = the renderers the main bundle needs (gallery grid, spec table), kept apart to keep first-load JS small |
| `src/home.js`, `src/team.js` | Page behaviour: menu, gallery filter, lightbox, enquiry form |
| `src/motion/` | GSAP + ScrollTrigger + Lenis (Prompt 3). `core.js` = plugins, token durations/easings, Lenis, `reveal()`; `hero.js`, `effects.js` (chrome, counts, bars, parallax, cars pin, marquee, wedge), `gallery.js` (hover, lightbox), `cars.js` (Abhimanyu teardown, mobile stop cards, evolution years, spec sheet), `sections.js` (Prompt 6A: About headline SplitText line masks, lap-timer stat rolls, achievements starting grid + award tags; digit strips rest on their final value in CSS), `journey.js` (Journey trail: own matchMedia; desktop ≥ 900×560 = pinned drive mode `.jr--drive`, drawn SVG buggy + hero dust engine, inspection cards, HUD, year tags, Abhimanyu at the 2026 finish; phones/short screens = card stack on the red line; reduced motion = final states. Inspiration kept in `docs/inspiration/journey/`), `index.js` = `initHomeMotion` / `initTeamMotion` with `gsap.matchMedia` |
| `src/styles/*.css` | `base.css` (tokens import, header, menu, footer), `components.css` (design-system components), `home.css`, `team.css` |
| `public/assets/` | Images shipped as-is: logo (`logo-gr.webp`, `logo-gr-light.webp`), icons (`favicon.ico`, `assets/icons/`, `site.webmanifest`), OG image `assets/og-image.jpg` (1200×630, re-render it if the hero changes), car cut-out `hero-car.webp` (1200w) + `hero-car-640.webp` (= Abhimanyu, M04; cut with rembg isnet from `archive/assets/photos/abhimanyu-hero-source.png`, contact shadow baked in). Dust is a canvas (`src/motion/dust.js`). The hero headline and wedge are HTML/CSS, `photos/abhimanyu-real-01.jpg`, `gallery/g8.webp`, `cars/abhimanyu-teardown.webp` (1513w full-res cut-out for the cars teardown: the hero's mask upscaled onto the 1536px source, see Prompt 5 commit) |
| `_ds/mtvna-design-system-*/` | **Our design system** (tokens, fonts, rules in `readme.md`) |
| `archive/claude-design/` | The original Claude Design source (`.dc.html` pages, runtime, export). **Visual reference** for "how it looked before". Serve the repo root (`archive` config in `.claude/launch.json`) and open `/archive/claude-design/Galactus%20Racing.dc.html` |
| `archive/assets/` | Images no page uses (hero-bg, hero-full, hero-galactus, hero-car png/webp, old hero-l-* text layers, hero-car-clean.png + hero-car-poster*.webp old poster cut-outs, photos/abhimanyu-hero-source.png) |
| `archive/baja-website/` | Old first draft. Ignore |
| `uploads/`, `scraps/` | Reference images only. Don't ship |

Don't build anything inside `.dc.html` any more; the archive is reference only.

## Hero car: Abhimanyu (M04)
- **Abhimanyu (M04) is our current car and THE car the landing page showcases.** The old placeholder name "GR-26 Valkyrie" is gone everywhere (hero spec strip, cars section, evolution row, gallery captions, data, admin seed).
- Hero: Abhimanyu is the main visual. Cut-out: `public/assets/hero-car.webp` (srcset with `hero-car-640.webp`). Real photo: `public/assets/photos/abhimanyu-real-01.jpg`.
- Cars section (Prompt 5, photo option, no CAD): Abhimanyu first as a pinned scroll **teardown**: a camera (transform on the cut-out) zooms to 4 stops (chassis, suspension, steering & cockpit, wheels & brakes), max zoom 2.2. Stops live in `cars.json → teardown[]`: `box`/`anchors` are fractions of the cut-out image (**re-measure them if the image changes**), `side` = callout side, `closeup` = optional real photo that replaces the zoomed crop. The camera keeps each callout outside its part's region by construction (`window.__td` exposes the rects for checks). Under 900px / reduced motion: 4 stacked crop cards, no pin. Then a pinned horizontal track of previous cars (scroll-snap row on phones) + evolution; "View specs" opens the spec sheet with a compare toggle.
- Hero headline size is fitted in JS (`fitHeadline` in `src/motion/hero.js`) to the car's alpha outline (`CONTOUR`, 16px gap). **If the car image changes, re-measure `CONTOUR`.** The car's own size uses the fixed `--fs-car` reference, not the headline.
- The hero spec strip reads its values from the current car in `src/data/cars.json` (single source). Weight and top speed are **left out of the hero while their value contains `[TODO]`** (my decision) and return once it is removed; the spec sheet still shows them marked.
- Abhimanyu's specs are **not verified**: every value is marked `[TODO]`; top speed shows `[TODO] km/h` until confirmed (the old site said 38 in the hero and 58 in the table).
- Older cars (GR-25 Raptor, GR-24 Titan, GR-01/05/09/12): names, years and specs are AI placeholders, all `[TODO]`.
- The full list of facts to confirm is in `docs/TODO-FACTS.md`.

## Target stack (after conversion)
- **Vite 8, multi-page, vanilla JS + CSS.** Pages: `index.html`, `team.html` (built), `admin.html` (dashboard). No React on the public pages.
- Content lives in `src/data/*.json` (stats, cars, journey, achievements, gallery, team, sponsors, packages, contact), seeded into the admin by `src/admin/api.js`, so the admin panel and a future backend can feed it later.
- Animation: **GSAP + ScrollTrigger**, **Lenis** smooth scroll driven from the GSAP ticker (`lenis.on('scroll', ScrollTrigger.update)`, `gsap.ticker.add(t => lenis.raf(t*1000))`, `gsap.ticker.lagSmoothing(0)`).
- 3D: **Three.js** (plain, ES modules via npm). Only in the Cars section, and only if it beats the photo.
- Before using any GSAP, ScrollTrigger, Lenis or Three.js API, check the current docs (Context7 MCP). Their APIs change.
- **Backend: Supabase** (built, Parts A + B) — Postgres + RLS, email login, image storage, Realtime. Dashboard edits show on open pages in about 1 s; enquiries land in the dashboard inbox live. Keep `src/data/*.json` shaped as the dashboard seeds them (they are the build-time HTML and the `reset_demo()` seed). Don't add any other backend (no Formspree/EmailJS/Firebase etc.). Details: `docs/backend.md`.
- Deploy: **Vercel**, live at https://galactus-racing-website.vercel.app (`vercel.json`: build `npm run build:admin`, output `dist`; auto-deploys from `main`; env vars `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_DATA_MODE`). Repo: `Sagar-0212/galactus-racing-website` (branch `main`).

## Design system (MTVNA) — follow it
Use tokens from `_ds/.../tokens/*.css`. Never hard-code a colour, font size, easing or duration that has a token.
- Paper `--paper-200` + `--grain`, ink `--ink-1000/900`, one accent red `--red-600`. No other hues. No gradients, no glassmorphism, no glow.
- Anton (display, uppercase, line-height .86), Archivo (body, caps labels), JetBrains Mono (specs, numbers, sector labels).
- Motifs: the black diagonal wedge (-17°), headline with the punchline in red, red hairlines, sector labels like `S03 / CARS`, checkered strip in the footer.
- Square corners (pill tags only exception). Hard 3px ink shadow on card hover. Glyph icons ↗ → ↓ ✕.

## Motion rules
- Feel: **quick, decisive, mechanical. Like a pit stop.** No bounce, no elastic, no wobble, no floaty drift.
- Easing: `--ease-out` cubic-bezier(.2,.7,0,1) for entrances. Scrubbed scroll uses `ease: "none"` or `--ease-in-out`.
- Durations: 120ms colour, 220ms transforms, 480ms reveals, 720ms wipes. Stagger 40–80ms.
- **Keep the motion that already exists** (it's good): loader, hero split on scroll (GALACTUS exits left, RACING right, buggy drives forward, wedge lags), clip-path reveals, count-ups, parallax, wedge rise, horizontal car track with progress bar, scroll-velocity skew on marquees, journey timeline, sector label + top progress bar, lightbox streak. Rebuild them cleaner; don't delete them.
- Animate only `transform`, `opacity`, `clip-path`. Never read layout (`getBoundingClientRect`, `offsetTop`) every frame. Measure on resize/refresh only.
- Use `gsap.matchMedia()`: desktop gets pins and parallax; under 900px **no pinning** for the cars track (vertical stack); `prefers-reduced-motion` shows final states instantly.

## Performance limits
- Total page weight on first load under 1.5MB on mobile. Images WebP/AVIF, `srcset`, lazy below the fold. Don't preload PNGs when a WebP exists.
- Keep unused heavy files out of `public/` (anything there ships). Unused originals live in `archive/assets/`.
- 3D: GLB under 2MB (Draco/Meshopt), lazy-loaded, render paused off-screen, DPR max 1.5, static image fallback on phones.
- Target: Lighthouse mobile performance 85+, 60fps scroll on a mid-range laptop.

## Content and honesty
Much of the current copy was written by AI as a placeholder. **Never invent or "improve" facts.** These must come from me, until then they are marked `[TODO]` in `src/data/*.json` (shown on the page as a small red `[TODO]`). The full checklist is `docs/TODO-FACTS.md`; when I confirm a fact, update the JSON, remove its `[TODO]`, and tick it there.
- Car names: our current car is **Abhimanyu (M04)** (confirmed). Older car names (GR-25 Raptor, GR-24 Titan, GR-01…12) are placeholders.
- Stats, results, awards, journey chapters, fundraising (₹7,80,000 of ₹12,00,000), package prices: placeholders.
- Abhimanyu's top speed: unknown (old site said 38 and 58 km/h).
- Email `team@galactusracing.in`, phone, socials, UPI: placeholders.
- Never put bank account numbers on the page. Never ship the mock admin password as real security.
- Real photos only: our car, our team, our events. Sponsor logos only for sponsors we actually have.

## How to work with me
- I'm comfortable with code (backend Java), newer to animation and 3D. Explain choices in short plain English.
- **One step at a time:** plan → build → verify → commit. Don't start the next step until I say go.
- **Verification uses `npm run preview` (port 4173), never the dev server. Every Playwright call has a 60s timeout.** (The dev server reloads the page on file changes and hung a run for 58 minutes.) Build first with `npm run build`. If a Playwright call fails twice, skip it and list it in the report; no call may run longer than 2 minutes.
- **Verify every step yourself** before reporting: run `npm run dev`, use Playwright/Chrome DevTools MCP to screenshot at **1440px and 390px**, scroll through animations in small steps, check the console is clean, and compare against the previous commit (or `archive/claude-design/` for the original look). Fix problems first, then report.
- Report: what changed, what you checked (with numbers), what's left. Short.
- Git commit after each working step.
