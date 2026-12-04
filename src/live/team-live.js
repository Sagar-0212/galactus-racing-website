// Team page live layer (lazy chunk, loaded by src/team.js after first paint).
// team_members changes -> leadership grid, sub-team intros ("n members"), member cards and the crew
// count are re-rendered in place. Cards that didn't change keep their state; new or edited ones rise in
// with the page's own card motion. The open sub-team tab stays open.
import { liveData } from './sync.js';
import { hash } from '../data/hash.js';
import { teamParts } from '../render/team.js';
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
  const box = lead.getBoundingClientRect(), above = box.bottom < 0;
  const cur = ($('[data-tabs] [aria-selected="true"]') || {}).dataset?.tab || p.first;

  const newLeads = swap(grid, p.leadCards, true);
  intros.innerHTML = p.intros;
  const newCards = swap(cards, p.cards, false);
  document.querySelectorAll('[data-panel] [data-team]').forEach((el) => { el.hidden = el.dataset.team !== cur; });
  const crew = $('[data-crew]'); if (crew) crew.textContent = p.crewLine;

  if (above) nudgeScroll(lead.getBoundingClientRect().height - box.height);
  if (!matchMedia(REDUCE).matches) [...newLeads, ...newCards.filter((el) => !el.hidden)].forEach((el, i) => riseIn(el, i * 60));
  ScrollTrigger.refresh();
}

export function startTeamLive() {
  let shown = ($('#leadership') || {}).dataset?.liveHash;
  liveData(['team'], (type, items) => {
    const h = hash(items);
    if (h === shown) return;
    shown = h;
    setTeam(items);
  });
}
