// Visitor analytics for the admin dashboard: page views plus downloads, buy clicks, app opens and WhatsApp enquiries.
// Each event becomes a row in site_events (Supabase). Nothing personal is sent:
//   - a random id for this tab's visit (sessionStorage, gone when the tab closes);
//   - the referring domain on the first page of a visit;
//   - the utm campaign the visit arrived by, kept for the tab's visit. A blog article on the portfolio links here with
//     utm_medium=blog&utm_campaign=<slug>, so a download or buy click after it is credited to that article ("blog:<slug>");
//   - mobile / tablet / desktop.
// Only the live site records anything (not localhost or previews), and bots are skipped.
// Visiting any page with ?notrack=1 turns tracking off in that browser (use it on your own devices); ?notrack=0 turns it back on.
import { supabase } from './supabase';

const cut = (value, max) => (value ? String(value).slice(0, max) : null);

function enabled() {
  if (typeof window === 'undefined' || !supabase) return false;
  try {
    const flag = new URLSearchParams(window.location.search).get('notrack');
    if (flag === '1') localStorage.setItem('ya-notrack', '1');
    if (flag === '0') localStorage.removeItem('ya-notrack');
    if (localStorage.getItem('ya-notrack') === '1') return false;
  } catch { /* storage blocked: still track */ }
  if (!/(^|\.)yusufaiman\.me$/.test(window.location.hostname)) return false;
  if (navigator.webdriver || /bot|crawl|spider|slurp|preview|lighthouse|headless/i.test(navigator.userAgent)) return false;
  return true;
}

function session() {
  try {
    let id = sessionStorage.getItem('ya-session');
    if (!id) { id = crypto.randomUUID(); sessionStorage.setItem('ya-session', id); }
    return id;
  } catch { return null; }
}

// The referring site, only for the first page of a visit, and only when it is another site.
function referrer() {
  try {
    if (sessionStorage.getItem('ya-ref-sent')) return null;
    sessionStorage.setItem('ya-ref-sent', '1');
  } catch { /* ignore */ }
  try {
    const host = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : '';
    return host && host !== window.location.hostname.replace(/^www\./, '') ? cut(host, 200) : null;
  } catch { return null; }
}

// "<utm_medium>:<utm_campaign>", read from the address on arrival and remembered for the visit.
function campaign() {
  try {
    const params = new URLSearchParams(window.location.search);
    const name = params.get('utm_campaign');
    if (name) sessionStorage.setItem('ya-campaign', `${params.get('utm_medium') || 'link'}:${name}`.slice(0, 150));
    return sessionStorage.getItem('ya-campaign');
  } catch { return null; }
}
// Read it now, before any route tidies the address with history.replaceState and drops the query.
if (typeof window !== 'undefined') campaign();

const device = () => (window.innerWidth < 640 ? 'mobile' : window.innerWidth < 1024 ? 'tablet' : 'desktop');

export function track(event, itemType, item = {}) {
  if (!enabled()) return;
  try {
    const from = campaign();
    supabase.from('site_events').insert({
      ...(from ? { campaign: from } : {}),
      site: 'hub',
      event,
      item_type: itemType || null,
      item_slug: cut(item.slug, 200),
      item_title: cut(item.title || item.name, 200),
      path: cut(window.location.pathname, 300),
      session_id: session(),
      referrer: event === 'page_view' ? referrer() : null,
      device: device(),
    }).then(() => {}, () => {});
  } catch { /* tracking must never break the page */ }
}

// Called whenever the page's head changes; counts each path once until the path changes.
let lastPath = '';
export function trackPageView() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === lastPath) return;
  lastPath = path;
  track('page_view', 'page');
}
