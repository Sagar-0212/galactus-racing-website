// Supabase connection settings (from .env.local / Vercel env vars, baked in at build time).
// Only the project URL and the publishable (anon) key ever reach the browser. Row Level Security in
// the database decides what that key may do (supabase/migrations/).
export const SB_URL = import.meta.env.VITE_SUPABASE_URL || '';
export const SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
// supabase (default) | mock. Mock = dashboard on localStorage, public site on its built-in content.
export const DATA_MODE = (import.meta.env.VITE_DATA_MODE || 'supabase').toLowerCase();
export const USE_SUPABASE = DATA_MODE !== 'mock' && !!SB_URL && !!SB_KEY;

// Public pages: anonymous client, loaded on demand (supabase-js is not in the first-load JS).
// No session storage: visitors never sign in.
let pub = null;
export function publicClient() {
  if (!USE_SUPABASE) return Promise.resolve(null);
  return pub || (pub = import('@supabase/supabase-js').then(({ createClient }) => createClient(SB_URL, SB_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })));
}
