// Records what visitors do on the hub (downloads, buy clicks, app opens, WhatsApp enquiries) for the admin dashboard.
// Fire and forget: it never blocks the click, and a failure is ignored. No personal data is sent.
import { supabase } from './supabase';

const cut = (value, max) => (value ? String(value).slice(0, max) : null);

export function track(event, itemType, item = {}) {
  if (!supabase) return;
  try {
    supabase.from('hub_events').insert({
      event,
      item_type: itemType || null,
      item_slug: cut(item.slug, 200),
      item_title: cut(item.title || item.name, 200),
      path: cut(window.location.pathname, 300),
    }).then(() => {}, () => {});
  } catch { /* tracking must never break the page */ }
}
