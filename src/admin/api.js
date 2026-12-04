// Galactus Racing admin: the ONE data layer the screens use. Picks the implementation at build time:
//   VITE_DATA_MODE=supabase (default) -> api.supabase.js (real database, login, storage, live inbox)
//   VITE_DATA_MODE=mock               -> api.mock.js (this browser's localStorage; offline backup)
// Both export the same functions; see the list at the top of api.mock.js.
import * as mock from './api.mock.js';
import * as live from './api.supabase.js';
import { USE_SUPABASE } from '../lib/supabase.js';

const impl = USE_SUPABASE ? live : mock;

export const DEMO = impl.DEMO;
export const TYPES = impl.TYPES;
export const ready = impl.ready;
export const login = (...a) => impl.login(...a);
export const logout = (...a) => impl.logout(...a);
export const session = (...a) => impl.session(...a);
export const list = (...a) => impl.list(...a);
export const get = (...a) => impl.get(...a);
export const create = (...a) => impl.create(...a);
export const update = (...a) => impl.update(...a);
export const remove = (...a) => impl.remove(...a);
export const reorder = (...a) => impl.reorder(...a);
export const uploadImage = (...a) => impl.uploadImage(...a);
export const enquiries = impl.enquiries;
export const resetDemo = (...a) => impl.resetDemo(...a);
