// Live content from Supabase for the public pages.
//   1. Fetch the given content types once (all in parallel). Over 3 s or any error: give up quietly,
//      the page keeps its built-in content.
//   2. Subscribe to Realtime row changes on their tables. Any change -> wait 120 ms (a reorder sends one
//      event per moved row; they share one fetch) -> re-select that table -> onData(type, items).
//   3. Catch up after a lost connection (re-subscribe) and when the tab becomes visible again.
// Errors are swallowed on purpose: visitors never see a backend problem.
import { publicClient } from '../lib/supabase.js';
import { TABLES, COLUMNS, fromRow } from '../data/tables.js';

const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms));

export async function liveData(types, onData, { limit = 3000 } = {}) {
  const started = performance.now();
  let client = null;
  try { client = await Promise.race([publicClient(), timeout(limit)]); } catch (e) { return; }
  if (!client) return;

  const fetchType = async (type) => {
    const { data, error } = await client.from(TABLES[type].table).select(COLUMNS(type)).order('sort_order').order('created_at');
    if (error) throw error;
    return data.map((r) => fromRow(type, r));
  };
  const safe = (type, items, initial) => { try { onData(type, items, { initial }); } catch (e) { /* keep the page as it is */ } };

  try {
    const left = Math.max(300, limit - (performance.now() - started));
    const all = await Promise.race([Promise.all(types.map(fetchType)), timeout(left)]);
    types.forEach((t, i) => safe(t, all[i], true));
  } catch (e) { /* slow or down: built-in content stays; Realtime below may still catch up later */ }

  // One fetch per burst: the first event schedules it (120 ms later); events before it runs ride along
  // (a reorder is one transaction, so the fetch already sees every row's new place). Events that arrive
  // while a fetch is running trigger one more fetch afterwards.
  const st = {};
  const refetch = (type) => {
    const s = st[type] || (st[type] = {});
    if (s.timer) return;
    if (s.busy) { s.again = true; return; }
    s.timer = setTimeout(async () => {
      s.timer = 0; s.busy = true;
      try { safe(type, await fetchType(type), false); } catch (e) { /* next event retries */ }
      s.busy = false;
      if (s.again) { s.again = false; refetch(type); }
    }, 120);
  };
  const ch = client.channel('site-content');
  types.forEach((type) => ch.on('postgres_changes', { event: '*', schema: 'public', table: TABLES[type].table }, () => refetch(type)));
  let joined = false;
  ch.subscribe((status) => {
    if (status !== 'SUBSCRIBED') return;
    if (joined) types.forEach(refetch); // re-joined after a drop: catch up on anything missed
    joined = true;
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') types.forEach(refetch); });
}
