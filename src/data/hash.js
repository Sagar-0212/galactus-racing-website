// Content hash: "did this item / section change?" without comparing DOM.
// Canonical form: ids and timestamps dropped, empty values ('' / null / false / []) dropped, keys
// sorted. So a src/data/*.json item and the same item read back from Supabase hash the same.
// Used at build time (data-key / data-live-hash attributes) and by the live layer (src/live/).
const SKIP = new Set(['id', 'sort_order', 'created_at', 'updated_at']);
export function canon(v) {
  if (typeof v === 'number') return String(v); // 2009 and "2009" (text column) are the same content
  if (Array.isArray(v)) return v.map(canon);
  if (v && typeof v === 'object') {
    const o = {};
    for (const k of Object.keys(v).sort()) {
      if (SKIP.has(k)) continue;
      const x = canon(v[k]);
      if (x === '' || x == null || x === false || (Array.isArray(x) && !x.length)) continue;
      o[k] = x;
    }
    return o;
  }
  return v;
}
// FNV-1a, 32 bit, base 36. Collisions don't matter much for a change check.
export function hash(v) {
  const s = JSON.stringify(canon(v));
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}
