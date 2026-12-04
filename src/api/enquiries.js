// Sponsorship enquiries from the public form (no login).
//   request body  {name, company, email, phone, interest, message}
//   resolves      {ok: true}           error -> thrown as Error(message)
// Supabase mode: inserted into the `enquiries` table (src/live/send-enquiry.js, loaded on submit so
// supabase-js stays out of the first-load JS). The dashboard's inbox shows it live.
// Mock mode (VITE_DATA_MODE=mock): simulated, nothing is sent.
import { USE_SUPABASE } from '../lib/supabase.js';

const FIELDS = ['name', 'company', 'email', 'phone', 'interest', 'message'];
const LIMITS = { name: 120, company: 200, email: 200, phone: 40, interest: 120, message: 4000 };

export async function submitEnquiry(data) {
  const body = Object.fromEntries(FIELDS.map((k) => [k, String(data[k] ?? '').trim().slice(0, LIMITS[k])]));
  if (!body.name || !body.email || !body.message) throw new Error('Name, email and message are required.');
  if (!USE_SUPABASE) {
    await new Promise((r) => setTimeout(r, 700));
    return { ok: true };
  }
  let send;
  try { ({ sendEnquiry: send } = await import('../live/send-enquiry.js')); } catch (e) { throw new Error('Could not send right now. Please try again, or email us.'); }
  await send(body);
  return { ok: true };
}
