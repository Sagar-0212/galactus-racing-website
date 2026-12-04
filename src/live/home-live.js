// Home page live layer (lazy chunk, loaded by src/home.js after the start lights).
// Each content type maps to the section(s) it feeds. A section is only touched when the data's content
// hash differs from what the page shows (the build writes data-live-hash; we keep it up to date).
import { liveData } from './sync.js';
import { hash } from '../data/hash.js';

export function startHomeLive(page) {
  const shown = {}; // type -> hash of what the page shows now
  const built = (sel) => (document.querySelector(sel) || {}).dataset?.liveHash;
  shown.gallery = built('#gallery');

  const apply = {
    gallery: (items) => page.setGallery(items),
  };

  liveData(Object.keys(apply), (type, items) => {
    const h = hash(items);
    if (h === shown[type]) return;
    shown[type] = h;
    apply[type](items);
  });
}
