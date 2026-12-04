/* Galactus Racing admin: data layer, Supabase version.
   Same functions as api.mock.js (see the list there), so the screens don't change.
   Security is in the database: Row Level Security lets only users listed in `admins` write content,
   read enquiries or upload images. This file only talks to Supabase with the publishable key and the
   signed-in admin's session. */
import { createClient } from '@supabase/supabase-js';
import { SB_URL, SB_KEY, USE_SUPABASE } from '../lib/supabase.js';
import { TABLES, toRow, fromRow, COLUMNS } from '../data/tables.js';
import subteams from '../data/subteams.json';
import sponsorsData from '../data/sponsors.json';

export const DEMO = false;
const BUCKET = 'site-images';
// Read-only types that stay in the JSON files (not edited in the dashboard).
const STATIC = { subteams: () => subteams, tiers: () => sponsorsData.tiers };
export const TYPES = [...Object.keys(TABLES), ...Object.keys(STATIC)];

// Not created in mock mode (api.js then never calls this file).
const sb = USE_SUPABASE ? createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'gr-admin-auth' } }) : null;

// ---------- errors: short, plain messages for the screens ----------
function fail(error, fallback = 'Something went wrong. Try again.') {
  const msg = String((error && (error.message || error.error_description)) || '');
  const e = new Error(fallback);
  if (/JWT|jwt|session|refresh token/i.test(msg) || error?.status === 401) { e.message = 'You have been signed out. Sign in again.'; e.code = 'auth'; }
  else if (error?.code === '42501' || /row-level security|permission|Unauthorized/i.test(msg) || error?.statusCode === '403') e.message = 'You don’t have permission to do that.';
  else if (/Failed to fetch|NetworkError|fetch failed|Load failed/i.test(msg)) e.message = 'No connection to the server. Check your internet and try again.';
  else if (error?.code === '23514') e.message = 'One of the values is not allowed (too long, or the wrong format). Check the form.';
  else if (error?.code === '23505') e.message = 'That already exists.';
  else if (/exceeded the maximum allowed size|Payload too large/i.test(msg)) e.message = 'That photo is too big (max 5 MB).';
  else if (/mime type|invalid_mime/i.test(msg)) e.message = 'Only photos can be uploaded (WebP, JPEG, PNG or AVIF).';
  return e;
}
const must = ({ data, error }, fallback) => { if (error) throw fail(error, fallback); return data; };

// ---------- session ----------
let user = null; // {email, name, role} when signed in AND listed in admins
async function loadAdmin(session) {
  if (!session) { user = null; return null; }
  const email = String(session.user.email || '').toLowerCase();
  const { data } = await sb.from('admins').select('name,email,role').eq('email', email).maybeSingle();
  user = data ? { email: data.email, name: data.name, role: data.role } : null;
  return user;
}
// Resolves once the stored session (if any) is checked. main.js waits for it before the first screen.
export const ready = !sb ? Promise.resolve() : sb.auth.getSession().then(({ data }) => loadAdmin(data.session)).catch(() => { user = null; });
if (sb) sb.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') user = null; });

export async function login(email, password) {
  const { data, error } = await sb.auth.signInWithPassword({ email: String(email || '').trim(), password });
  if (error) {
    if (/Invalid login credentials/i.test(error.message)) throw new Error('That email and password don’t match. Check both and try again.');
    throw fail(error, 'Could not sign in. Try again.');
  }
  if (!(await loadAdmin(data.session))) {
    await sb.auth.signOut();
    throw new Error('This account isn’t an admin of the website. Ask the team’s website lead to add you.');
  }
  return { email: user.email, name: user.name };
}
export function logout() { user = null; sb.auth.signOut().catch(() => {}); }
export function session() { return user ? { email: user.email, name: user.name } : null; }
function requireLogin() { if (!user) { const e = new Error('You have been signed out. Sign in again.'); e.code = 'auth'; throw e; } }

// ---------- content ----------
const T = (type) => {
  const def = TABLES[type];
  if (!def) throw new Error('Unknown content type: ' + type);
  return def.table;
};
async function rows(type) {
  return must(await sb.from(T(type)).select(COLUMNS(type)).order('sort_order').order('created_at'), 'Could not load the list. Check your internet and try again.');
}

export async function list(type) {
  requireLogin();
  if (STATIC[type]) return structuredClone(STATIC[type]());
  if (type === 'enquiries') return enquiries.list();
  return (await rows(type)).map((r) => fromRow(type, r));
}
export async function get(type, id) {
  requireLogin();
  const r = must(await sb.from(T(type)).select(COLUMNS(type)).eq('id', id).maybeSingle(), 'Could not load that item.');
  return r ? fromRow(type, r) : null;
}

// at = position (Undo puts a deleted item back where it was, with the same id).
export async function create(type, data, { at } = {}) {
  requireLogin();
  // Undo needs the current order to put the item back in place; a plain Add is one request
  // (sort_order -1 = "append": the database trigger sets max + 1).
  const place = Number.isInteger(at);
  const ids = place ? (await rows(type)).map((r) => r.id) : [];
  const row = toRow(type, data);
  if (!data.id) delete row.id;
  row.sort_order = -1;
  const saved = must(await sb.from(T(type)).insert(row).select(COLUMNS(type)).single(), 'Could not save. Try again.');
  if (place && at < ids.length) {
    ids.splice(Math.max(0, at), 0, saved.id);
    must(await sb.rpc('reorder_rows', { tbl: T(type), ids }), 'Saved, but the order could not be updated.');
  }
  return fromRow(type, saved);
}
export async function update(type, id, patch) {
  requireLogin();
  const row = toRow(type, { ...patch, id: undefined });
  delete row.id;
  const data = must(await sb.from(T(type)).update(row).eq('id', id).select(COLUMNS(type)), 'Could not save. Try again.');
  if (!data.length) throw new Error('Could not save: that item no longer exists, or you don’t have permission to change it.');
  return fromRow(type, data[0]);
}
export async function remove(type, id) {
  requireLogin();
  const all = await rows(type), index = all.findIndex((r) => r.id === id);
  if (index < 0) throw new Error('That item no longer exists. It may have been deleted.');
  const gone = must(await sb.from(T(type)).delete().eq('id', id).select('id'), 'Could not delete. Try again.');
  if (!gone.length) throw new Error('You don’t have permission to do that.');
  return { item: fromRow(type, all[index]), index };
}
export async function reorder(type, ids) {
  requireLogin();
  must(await sb.rpc('reorder_rows', { tbl: T(type), ids }), 'Could not save the new order. Try again.');
  return list(type);
}

// The screen has already resized the photo to WebP (src/admin/image.js). Stored under a random name,
// so a replaced photo never shows a cached old version.
export async function uploadImage(blob, { name = 'photo.webp' } = {}) {
  requireLogin();
  const ext = (blob.type.split('/')[1] || 'webp').replace('jpeg', 'jpg');
  const path = `uploads/${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
  must(await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || 'image/webp', cacheControl: '31536000', upsert: false }), 'Could not upload the photo. Try again.');
  const { data } = sb.storage.from(BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, bytes: blob.size, name };
}

// ---------- enquiries ----------
export const enquiries = {
  async list() {
    requireLogin();
    const data = must(await sb.from('enquiries').select(COLUMNS('enquiries')).order('created_at', { ascending: false }), 'Could not load the enquiries.');
    return data.map((r) => fromRow('enquiries', r));
  },
  async setStatus(id, status) {
    if (!['New', 'Contacted', 'Closed'].includes(status)) throw new Error('Unknown status.');
    return update('enquiries', id, { status, read: true });
  },
  async setRead(id, read) { return update('enquiries', id, { read: !!read }); },
  // Live inbox: calls cb({type, item}) for every new or changed enquiry. Returns an unsubscribe function.
  subscribe(cb) {
    const ch = sb.channel('admin-enquiries')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'enquiries' }, (p) => cb({ type: p.eventType, item: p.new && p.new.id ? fromRow('enquiries', p.new) : null }))
      .subscribe();
    return () => { sb.removeChannel(ch); };
  },
};

// Settings → "Reset demo data": puts every content table back to the starting content (enquiries kept).
export async function resetDemo() { requireLogin(); must(await sb.rpc('reset_demo'), 'Could not reset the content. Try again.'); }
