// Sends one enquiry to Supabase (lazy chunk: only loaded when someone presses "Send enquiry").
import { publicClient } from '../lib/supabase.js';
import { toRow } from '../data/tables.js';

export async function sendEnquiry(body) {
  const client = await publicClient();
  if (!client) throw new Error('Could not send right now. Please try again, or email us.');
  // Insert only: Row Level Security lets anyone add an enquiry (status New, unread) but not read them back.
  const { error } = await client.from('enquiries').insert(toRow('enquiries', body));
  if (error) throw new Error(error.code === '23514' ? 'Check your email address and message, then try again.' : 'Could not send right now. Please try again, or email us.');
}
