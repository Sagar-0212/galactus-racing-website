// Team page live layer (lazy chunk, loaded by src/team.js after first paint).
// team_members changes -> leadership grid, sub-team intros ("n members"), member cards and the crew
// count are re-rendered in place. Cards that didn't change keep their state; new or edited ones rise in
// with the page's own card motion. The open sub-team tab stays open.
import { liveData } from './sync.js';
import { hash } from '../data/hash.js';
import { teamParts } from '../render/team.js';
import { contactDetails } from '../render/layout.js';
import { hash as h } from '../data/hash.js';
import builtContact from '../data/contact.json';
import site from '../data/site.json';
import subteams from '../data/subteams.json';
import { riseIn, nudgeScroll, ScrollTrigger, REDUCE } from '../motion/index.js';

const $ = (s, el = document) => el.querySelector(s);

// Replace a container's keyed children. Returns the new elements whose content key is new.
function swap(container, html, markKept) {
  const old = new Map();
  container.querySelectorAll(':scope > [data-key]').forEach((el) => old.set(el.dataset.key, (old.get(el.dataset.key) || 0) + 1));
  container.innerHTML = html;
  const fresh = [];
  container.querySelectorAll(':scope > [data-key]').forEach((el) => {
    const n = old.get(el.dataset.key);
    if (n) { old.set(el.dataset.key, n - 1); if (markKept) el.setAttribute('data-done', ''); }
    else fresh.push(el);
  });
  return fresh;
}

function setTeam(team) {
  const p = teamParts({ team, subteams });
  const lead = $('#leadership'), grid = $('.tm-lead__grid'), intros = $('.tm-panel__intros'), cards = $('.tm-sub__grid');
  if (!grid || !intros || !cards) return;
  const box = lead.getBoundingClientRect(), above = box.bottom <= ($('[data-hdr]') || {}).offsetHeight, y0 = scrollY; // ends under the fixed header or higher
  const cur = ($('[data-tabs] [aria-selected="true"]') || {}).dataset?.tab || p.first;

  const newLeads = swap(grid, p.leadCards, true);
  intros.innerHTML = p.intros;
  const newCards = swap(cards, p.cards, false);
  document.querySelectorAll('[data-panel] [data-team]').forEach((el) => { el.hidden = el.dataset.team !== cur; });
  const crew = $('[data-crew]'); if (crew) crew.textContent = p.crewLine;

  // Absolute target: Chrome's scroll anchoring may already have moved the page.
  if (above) nudgeScroll(y0 + lead.getBoundingClientRect().height - box.height - scrollY);
  if (!matchMedia(REDUCE).matches) [...newLeads, ...newCards.filter((el) => !el.hidden)].forEach((el, i) => riseIn(el, i * 60));
  ScrollTrigger.refresh();
}

// contact_links -> footer contact block + the Apply button (Google Form link, or the footer).
function setContact(contact) {
  const box = $('.tm-foot .contact__info'), now = document.createElement('template');
  now.innerHTML = contactDetails({ contact, wrapEmail: true });
  const b = now.content.querySelector('.contact__info');
  if (box && b && box.innerHTML !== b.innerHTML) box.replaceChildren(...b.childNodes);
  const btn = $('[data-apply]'), url = (contact.find((c) => c.kind === 'Apply') || {}).value;
  if (!btn) return;
  if (url) { btn.setAttribute('href', url); btn.target = '_blank'; btn.rel = 'noopener'; }
  else { btn.setAttribute('href', '#contact'); btn.removeAttribute('target'); btn.removeAttribute('rel'); }
  const icon = $('.btn__icon', btn); if (icon) icon.textContent = url ? '↗' : '↓';
}
// site_settings -> the © line.
function setSiteName(rows) {
  const name = (rows[0] || {}).siteName || site.name;
  document.querySelectorAll('.foot__bar > span:first-child').forEach((el) => { el.textContent = `© 2026 ${name}, RIT Rajaramnagar`; });
}

// Test hook: with ?livelog in the URL, every patched type is logged to window.__live.
const LOG = /[?&]livelog/.test(location.search) ? (window.__live = []) : null;

export function startTeamLive() {
  const shown = { team: ($('#leadership') || {}).dataset?.liveHash, contact: h(builtContact), settings: h([site.name]) };
  const view = { team: (x) => x, contact: (x) => x, settings: (rows) => rows.map((r) => r.siteName) };
  const apply = { team: setTeam, contact: setContact, settings: setSiteName };
  liveData(Object.keys(apply), (type, items) => {
    const k = hash(view[type](items));
    if (k === shown[type]) return;
    apply[type](items);
    shown[type] = k;
    if (LOG) LOG.push({ type, at: Math.round(performance.now()) });
  });
}
