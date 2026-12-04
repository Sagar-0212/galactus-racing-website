// Renderers the home page also needs at runtime (src/home.js): the gallery grid and the spec table.
// The rest of the section renderers (./home.js) are only loaded with the live layer (src/live/).
import { esc, t, slot } from './ui.js';
import { hash } from '../data/hash.js';

// Full spec table for one car, or two cars side by side.
export function specTable(a, b) {
  const keys = [...new Set([...a.specs.map((s) => s.k), ...(b ? b.specs.map((s) => s.k) : [])])];
  const v = (c, k) => (c.specs.find((s) => s.k === k) || {}).v || '[TODO]';
  const head = b ? `<thead><tr><th scope="col"><span class="sr-only">Spec</span></th><th scope="col">${t(a.name)}</th><th scope="col">${t(b.name)}</th></tr></thead>` : '';
  const rows = keys.map((k) => `<tr><th scope="row">${esc(k)}</th><td>${t(v(a, k))}</td>${b ? `<td>${t(v(b, k))}</td>` : ''}</tr>`).join('');
  return `<table class="sheet__table${b ? ' sheet__table--cmp' : ''}">${head}<tbody>${rows}</tbody></table>`;
}

export const GAL_CATS = { race: 'Race day', workshop: 'Workshop', team: 'Team', testing: 'Testing' };
export const galColCount = (w) => (w < 640 ? 1 : w < 960 ? 2 : 3);

// Also used at runtime by src/home.js when the column count changes. Every photo is rendered (so the
// filter can move the same nodes with GSAP Flip); the ones outside `filter` are [hidden] at the end of
// column 1. data-open is the photo's index in the full list.
export function galleryGrid(items, nCols, filter = 'all') {
  // Column drift rates (see columnParallax): the middle column lags, the outer ones lead.
  const speeds = [0.12, 0.04, 0.09];
  const vis = items.filter((g) => filter === 'all' || g.category === filter);
  const cols = Array.from({ length: nCols }, () => []);
  vis.forEach((g, k) => cols[k % nCols].push(g));
  items.filter((g) => !vis.includes(g)).forEach((g) => cols[0].push(g));
  return cols.map((col, i) => `<div class="gal__col" data-speed="${nCols === 1 ? 0 : speeds[i]}">${col.map((g, r) => {
    const cat = GAL_CATS[g.category], gi = items.indexOf(g);
    return `<figure class="gal__fig" data-reveal="" data-delay="${i * 90 + r * 120}" data-flip-id="${esc(g.id)}" data-key="${hash(g)}"${vis.includes(g) ? '' : ' hidden'}>
        <div class="gal__card" data-gcard="" style="aspect-ratio:${esc(g.shape)}">
          <div class="gal__img" data-gimg="">${slot({ src: g.photo, alt: g.alt || g.caption, placeholder: g.caption })}</div>
          <div class="gal__ov" data-gov="" aria-hidden="true"></div>
          <div class="gal__cap" data-gcap="" aria-hidden="true"><span class="gal__cap-cat">${esc(cat)}</span><span class="gal__cap-text">${esc(g.caption)}</span><span class="gal__cap-line"></span></div>
          <button type="button" class="gal__btn" data-gbtn="" data-open="${gi}" aria-label="View ${esc(g.caption)} fullscreen">↗</button>
        </div>
        <figcaption class="gal__figcap"><span>${esc(g.caption)}</span><span class="gal__figcap-cat">${esc(cat)}</span></figcaption>
      </figure>`;
  }).join('')}</div>`).join('');
}

