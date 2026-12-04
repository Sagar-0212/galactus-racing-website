// One place that maps the dashboard's content types (camelCase fields, as in src/data/*.json and
// src/admin/schema.js) to the Supabase tables (snake_case columns, supabase/migrations/).
// Used by the Supabase admin API (src/admin/api.supabase.js), the public live layer (src/live/) and
// the seed generator (scripts/gen-seed.mjs).

// cols: field -> column. Fields not listed are not stored.
export const TABLES = {
  settings: { table: 'site_settings', single: true, cols: { siteName: 'site_name', contactEmail: 'contact_email' } },
  stats: { table: 'stats', cols: { n: 'n', suffix: 'suffix', label: 'label', todo: 'todo' } },
  cars: {
    table: 'cars',
    cols: { name: 'name', code: 'code', season: 'season', current: 'is_current', tag: 'tag', desc: 'description', photo: 'photo', photoAlt: 'photo_alt', photoSize: 'photo_size', specs: 'specs', teardown: 'teardown' },
  },
  evolution: { table: 'car_timeline', cols: { year: 'year', name: 'name', note: 'note' } },
  journey: { table: 'journey_chapters', cols: { title: 'title', date: 'date_label', year: 'year', story: 'story', photo: 'photo', photoAlt: 'photo_alt' } },
  podiums: { table: 'podiums', cols: { year: 'year', place: 'place', title: 'title', event: 'event', detail: 'detail', featured: 'featured' } },
  milestones: { table: 'milestones', cols: { year: 'year', title: 'title', detail: 'detail' } },
  totals: { table: 'achievement_totals', cols: { n: 'n', label: 'label', todo: 'todo' } },
  awards: { table: 'awards', cols: { title: 'title' } },
  gallery: { table: 'gallery_photos', cols: { photo: 'photo', alt: 'alt', caption: 'caption', category: 'category', shape: 'shape' } },
  team: { table: 'team_members', cols: { name: 'name', role: 'role', group: 'team_group', bio: 'bio', linkedin: 'linkedin', photo: 'photo', photoAlt: 'photo_alt' } },
  sponsors: { table: 'sponsors', cols: { name: 'name', tier: 'tier', logo: 'logo', logoAlt: 'logo_alt', url: 'url', active: 'active' } },
  fundraising: { table: 'fundraising', single: true, cols: { raised: 'raised', goal: 'goal', todo: 'todo', brochure: 'brochure', interestOptions: 'interest_options' } },
  budget: { table: 'budget_items', cols: { label: 'label', amount: 'amount' } },
  packages: { table: 'packages', cols: { name: 'name', price: 'price', plus: 'plus', featured: 'featured', perks: 'perks', todo: 'todo' } },
  contact: { table: 'contact_links', cols: { kind: 'kind', label: 'label', value: 'value', display: 'display', primary: 'is_primary', todo: 'todo' } },
  admins: { table: 'admins', cols: { name: 'name', email: 'email', role: 'role' } },
  enquiries: {
    table: 'enquiries', readOnlyCols: ['created_at'],
    cols: { name: 'name', company: 'company', email: 'email', phone: 'phone', interest: 'interest', message: 'message', status: 'status', read: 'is_read', notes: 'notes', receivedAt: 'created_at' },
  },
};

// Number columns: the dashboard's number inputs may hand over strings.
const NUMS = new Set(['n', 'season', 'year', 'raised', 'goal', 'amount', 'price']);
const NUM_TABLES_TEXT_YEAR = new Set(['evolution']); // car_timeline.year is text ("2009")

// Item (dashboard shape) -> row. Only known fields; undefined fields are left out (column default).
export function toRow(type, item) {
  const def = TABLES[type], row = {};
  for (const [k, col] of Object.entries(def.cols)) {
    if (item[k] === undefined || (def.readOnlyCols || []).includes(col)) continue;
    let v = item[k];
    if (NUMS.has(k) && !(k === 'year' && NUM_TABLES_TEXT_YEAR.has(type))) v = v === '' || v == null ? null : Number(v);
    if (k === 'year' && NUM_TABLES_TEXT_YEAR.has(type)) v = String(v ?? '');
    if (type === 'admins' && k === 'email') v = String(v || '').trim().toLowerCase();
    row[col] = v;
  }
  if (item.id) row.id = item.id;
  return row;
}

// Row -> item (dashboard shape). Keeps the uuid as `id`.
export function fromRow(type, row) {
  const def = TABLES[type], item = { id: row.id };
  for (const [k, col] of Object.entries(def.cols)) if (row[col] !== undefined) item[k] = row[col];
  if (type === 'cars' && item.teardown == null) delete item.teardown;
  if (type === 'cars' && item.photoSize == null) delete item.photoSize;
  return item;
}

export const COLUMNS = (type) => ['id', 'sort_order', ...Object.values(TABLES[type].cols)].join(',');

// Content hashing lives in ./hash.js (small, also used by the build-time render).
export { canon, hash } from './hash.js';
