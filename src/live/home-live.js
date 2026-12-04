// Home page live layer (lazy chunk, loaded by src/home.js after the start lights).
// Each content type maps to the section(s) it feeds. A section is only touched when the type's content
// hash differs from what the page shows (at first: the build's src/data/*.json, which is what the
// built HTML was rendered from).
//
// How a section is patched without replaying the page:
//   - The section is rendered twice with the same pure functions the build uses (src/render/home.js):
//     once with the data the page shows now, once with the new data. Nothing on the page is touched
//     until both renders succeeded.
//   - Lists (stats, podiums, packages…): each item's rendered HTML is its key. Items whose HTML didn't
//     change keep their DOM node (and so their finished animation and listeners); new or edited ones
//     are inserted and animated in with the section's own motion helpers; removed ones go.
//   - Single blocks (₹ raised, contact info, hero spec strip): replaced only if their HTML changed.
//   - Pinned sections (Cars, Journey): their motion is reverted, the content re-rendered, the motion
//     built again (src/motion/index.js rebuildCars / rebuildJourney).
//   - If the changed section is above the screen, the scroll moves by the height change, so what the
//     visitor is looking at doesn't jump. Then one (debounced) ScrollTrigger refresh.
import { liveData } from './sync.js';
import { hash } from '../data/hash.js';
import * as R from '../render/home.js';
import { contactDetails } from '../render/layout.js';
import { gsap, tokens, reveal, rolls, startingGrid, brandPulse, counts, finalCounts, ScrollTrigger, REDUCE, DESKTOP } from '../motion/index.js';
import cars from '../data/cars.json';
import evolution from '../data/evolution.json';
import journey from '../data/journey.json';
import achievements from '../data/achievements.json';
import sponsorsJson from '../data/sponsors.json';
import fundraisingJson from '../data/fundraising.json';
import packages from '../data/packages.json';
import stats from '../data/stats.json';
import contact from '../data/contact.json';
import gallery from '../data/gallery.json';
import site from '../data/site.json';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const still = () => matchMedia(REDUCE).matches;
const parse = (html) => { const t = document.createElement('template'); t.innerHTML = html; return t.content; };

// What the page shows now, per content type (dashboard shape). Starts as the build's data.
const items = {
  cars, evolution, journey, stats, contact, gallery, packages,
  podiums: achievements.podiums, milestones: achievements.milestones, totals: achievements.totals, awards: achievements.awards,
  sponsors: sponsorsJson.sponsors,
  fundraising: [{ raised: fundraisingJson.raised, goal: fundraisingJson.goal, todo: fundraisingJson.todo, brochure: fundraisingJson.brochure || '', interestOptions: fundraisingJson.interestOptions }],
  budget: fundraisingJson.budget,
  settings: [{ siteName: site.name }],
};
// Only the parts of a type that the public page shows count as a change.
const VIEW = { settings: (xs) => xs.map((x) => x.siteName) };
const key = (type, xs) => hash(VIEW[type] ? VIEW[type](xs) : xs);

// The data object the render functions take (same shape as vite.config.js loadData()).
const data = (it) => ({
  cars: it.cars, evolution: it.evolution, journey: it.journey, stats: it.stats, contact: it.contact, packages: it.packages,
  achievements: { podiums: it.podiums, milestones: it.milestones, totals: it.totals, awards: it.awards },
  sponsors: { ...sponsorsJson, sponsors: it.sponsors },
  fundraising: { ...fundraisingJson, ...(it.fundraising[0] || {}), budget: it.budget },
});

// ---------- DOM patching ----------
const itemKey = (el) => el.outerHTML.replace(/ data-delay="[^"]*"/g, '');
// box = the list on the page; was / now = the same list rendered from the old / new data.
// Returns the inserted (new or edited) elements.
function patchList(box, was, now) {
  const pool = new Map(), olds = [...was.children].map(itemKey);
  [...box.children].forEach((el, i) => { const k = olds[i]; if (k == null) return; if (!pool.has(k)) pool.set(k, []); pool.get(k).push(el); });
  const fresh = [];
  const next = [...now.children].map((el) => { const keep = (pool.get(itemKey(el)) || []).shift(); if (keep) return keep; fresh.push(el); return el; });
  box.replaceChildren(...next);
  return fresh;
}
// Replace a block's content if its HTML changed. Returns true when it did.
function patchBlock(box, was, now) {
  if (!box || !now || was.innerHTML === now.innerHTML) return false;
  box.replaceChildren(...now.childNodes);
  return true;
}

// Keep the view still when a section above the screen changes height. "Above" = it ends under the
// fixed header or higher (the visitor is looking at what comes after it).
const HIDDEN_TOP = () => (document.querySelector('[data-hdr]') || {}).offsetHeight || 0;
let page = null, refreshT = 0;
// The target is absolute (scroll before + height change): Chrome's own scroll anchoring may already
// have moved the page, so a relative nudge would correct twice.
function keepView(sec, fn) {
  const r = sec.getBoundingClientRect(), above = r.bottom <= HIDDEN_TOP(), y0 = scrollY;
  fn();
  if (above) settle(y0 + sec.getBoundingClientRect().height - r.height);
}
const settle = (y) => { if (Math.abs(y - scrollY) >= 1) page.motion.nudge(y - scrollY); };
function refreshSoon() { clearTimeout(refreshT); refreshT = setTimeout(() => ScrollTrigger.refresh(), 60); }

// ---------- Entrances for new or edited items (the sections' own motion) ----------
// A tiny stand-in for a root element, so the section helpers (which query a root) only see `els`.
const scope = (els) => ({
  querySelectorAll: (s) => els.flatMap((e) => [...(e.matches(s) ? [e] : []), ...e.querySelectorAll(s)]),
  querySelector(s) { return this.querySelectorAll(s)[0] || null; },
});
const moving = (fn) => (els) => { if (!still()) fn(els); };
const fadeIn = (el) => { if (still() || !el) return; const t = tokens(); gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: t.base, ease: t.out, clearProps: 'opacity' }); };
const endY = (s) => -100 * (s.children.length - 1) / s.children.length;
const ENTER = {
  reveal: moving((els) => els.forEach((el) => reveal(el, { y: innerWidth < 900 ? 28 : 56, skew: innerWidth < 900 ? 0 : 2 }))),
  stats: moving((els) => { ENTER.reveal(els); rolls(scope(els)); counts(scope(els)); }),
  podiums: moving((els) => startingGrid(scope(els), matchMedia(DESKTOP).matches)),
  totals: (els) => (still() ? finalCounts(scope(els)) : counts(scope(els))),
  awards: moving((els) => {
    const t = tokens();
    gsap.fromTo(els, { x: -32, opacity: 0, clipPath: 'inset(0% 100% 0% 0%)' }, { x: 0, opacity: 1, clipPath: 'inset(0% 0% 0% 0%)', duration: t.base, ease: t.out, stagger: 0.07,
      scrollTrigger: { trigger: els[0].parentElement, start: 'top 92%', once: true }, clearProps: 'transform,opacity,clipPath' });
  }),
  budget: moving((els) => {
    const t = tokens(), bars = els.map((li) => $('[data-ibar]', li)).filter(Boolean);
    if (!bars.length) return;
    gsap.fromTo(bars, { scaleX: 0 }, { scaleX: (i, b) => +getComputedStyle(b).getPropertyValue('--p') || 1, duration: t.slow, ease: t.out, stagger: 0.12,
      scrollTrigger: { trigger: els[0].parentElement, start: 'top 88%', once: true }, clearProps: 'transform' });
  }),
  sponsors: moving((els) => { ENTER.reveal(els); brandPulse(scope(els)); }),
  raised: moving((box) => {
    const t = tokens(), strips = $$('[data-strip]', box);
    if (strips.length) gsap.fromTo(strips, { yPercent: 0 }, { yPercent: (i, s) => endY(s), duration: t.wipe * 1.6, ease: 'power2.out', clearProps: 'transform',
      scrollTrigger: { trigger: box, start: 'top 92%', once: true } });
  }),
};

// ---------- Sections ----------
// Render `fn` with the current and the next data; only then switch `items` over and patch.
function section(fn, type, next, sel, parts) {
  const was = parse(fn(data(items)));
  const nextItems = { ...items, [type]: next };
  const now = parse(fn(data(nextItems))); // throws (page untouched) if the new data can't be rendered
  items[type] = next;
  const sec = $(sel); if (!sec) return;
  keepView(sec, () => parts.forEach(([s, kind]) => {
    const box = $(s, sec), a = $(s, was), b = $(s, now);
    if (!box || !a || !b) return;
    if (kind === 'block' || kind === 'raised') { if (patchBlock(box, a, b)) (kind === 'raised' ? ENTER.raised : fadeIn)(box); return; }
    const fresh = patchList(box, a, b);
    if (fresh.length && ENTER[kind]) ENTER[kind](fresh);
  }));
  refreshSoon();
}

function heroSpec(type, next) { section(R.hero, type, next, '#home', [['[data-hero-spec]', 'block']]); }

function invest(type, next) {
  const before = data(items).fundraising.interestOptions;
  section(R.invest, type, next, '#invest', [
    ['.inv__raised', 'raised'], ['.inv__budget', 'budget'], ['.inv__pks', 'reveal'], ['.inv__aside', 'block'],
  ]);
  const opts = data(items).fundraising.interestOptions || [];
  if (hash(opts) !== hash(before)) page.setInterest(opts);
}

// Cars + timeline: the pinned teardown and the horizontal rail are rebuilt.
function carsSection(type, next) {
  const nextItems = { ...items, [type]: next };
  const neu = parse(R.cars(data(nextItems))).firstElementChild; // throws (page untouched) if it can't render
  if (type === 'cars') heroSpec(type, next); // also switches items.cars
  items[type] = next;
  page.setCars(items.cars);
  const sec = $('#cars'); if (!sec) return;
  let h0 = 0, y0 = 0, above = false;
  const measure = () => { const r = sec.getBoundingClientRect(); h0 = r.height; y0 = scrollY; above = r.bottom <= HIDDEN_TOP(); };
  page.motion.rebuildCars(() => sec.replaceChildren(...neu.childNodes), measure).then(() => { if (above) settle(y0 + sec.getBoundingClientRect().height - h0); });
}

// Journey: chapter count changes the trail's gates, height and counter, so the section is rebuilt.
// The buggy (with the running dust canvas) and the already-revealed heading are kept.
function journeySection(type, next) {
  const neu = parse(R.journey(data({ ...items, [type]: next }))).firstElementChild;
  items[type] = next;
  const sec = $('#journey'); if (!sec) return;
  let h0 = 0, y0 = 0, above = false;
  const measure = () => { const r = sec.getBoundingClientRect(); h0 = r.height; y0 = scrollY; above = r.bottom <= HIDDEN_TOP(); };
  page.motion.rebuildJourney(() => {
    const buggy = $('[data-jbuggy]', sec), done = $$('.jr__side [data-reveal]', sec).map((el) => el.hasAttribute('data-done'));
    sec.setAttribute('style', neu.getAttribute('style') || '');
    sec.replaceChildren(...neu.childNodes);
    const nb = $('[data-jbuggy]', sec); if (buggy && nb) nb.replaceWith(buggy);
    $$('.jr__side [data-reveal]', sec).forEach((el, i) => { if (done[i]) el.setAttribute('data-done', ''); });
  }, measure).then(() => { if (above) settle(y0 + sec.getBoundingClientRect().height - h0); });
}

function contactSection(type, next) {
  const now = parse(contactDetails({ contact: next, copyEmail: true }));
  invest(type, next); // the "Direct support" box reads contact too (switches items.contact)
  const sec = $('#contact'), box = sec && $('.contact__info', sec), b = $('.contact__info', now);
  if (box && b && box.innerHTML !== b.innerHTML) keepView(sec, () => { box.replaceChildren(...b.childNodes); fadeIn(box); });
}

function settings(type, next) {
  items[type] = next;
  const name = (next[0] || {}).siteName || site.name;
  $$('.foot__bar > span:first-child').forEach((el) => { el.textContent = `© 2026 ${name}, RIT Rajaramnagar`; });
}

// Test hook: with ?livelog in the URL, every patched type is logged to window.__live (timing checks).
const LOG = /[?&]livelog/.test(location.search) ? (window.__live = []) : null;

export function startHomeLive(p) {
  page = p;
  const shown = {};
  for (const t of Object.keys(items)) shown[t] = key(t, items[t]);
  shown.gallery = ($('#gallery') || {}).dataset?.liveHash || shown.gallery;

  const apply = {
    gallery: (next) => { items.gallery = next; page.setGallery(next); },
    cars: (next) => carsSection('cars', next),
    evolution: (next) => carsSection('evolution', next),
    journey: (next) => journeySection('journey', next),
    stats: (next) => section(R.about, 'stats', next, '#about', [['.about__stats', 'stats']]),
    podiums: (next) => section(R.achievements, 'podiums', next, '#achievements', [['.ach__cards', 'podiums']]),
    milestones: (next) => section(R.achievements, 'milestones', next, '#achievements', [['.ach__list', 'reveal']]),
    totals: (next) => section(R.achievements, 'totals', next, '#achievements', [['.ach__totals', 'totals']]),
    awards: (next) => section(R.achievements, 'awards', next, '#achievements', [['.ach__awards', 'awards']]),
    sponsors: (next) => section(R.sponsors, 'sponsors', next, '#sponsors', [['.sp__tiers', 'sponsors']]),
    fundraising: (next) => invest('fundraising', next),
    budget: (next) => invest('budget', next),
    packages: (next) => invest('packages', next),
    contact: (next) => contactSection('contact', next),
    settings: (next) => settings('settings', next),
  };

  liveData(Object.keys(apply), (type, next) => {
    const h = key(type, next);
    if (h === shown[type]) return;
    apply[type](next);
    shown[type] = h; // only after a successful patch: a failed render is retried on the next change
    if (LOG) LOG.push({ type, at: Math.round(performance.now()) });
  });
}
