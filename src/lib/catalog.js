// Catalog store: products (resources), courses, apps and services.
// Renders instantly from the last good copy (localStorage) or the bundled fallback,
// then refreshes from Supabase. If Supabase is unreachable (e.g. a paused free project),
// visitors still see the fallback catalog instead of an empty page.
import { useSyncExternalStore } from 'react';
import { supabase } from './supabase';
import { products as fallbackProducts } from '../data/catalog/products.js';
import { courses as fallbackCourses } from '../data/catalog/courses.js';
import { applications as fallbackApps } from '../data/catalog/applications.js';
import { services as fallbackServices } from '../data/services/services.js';
import { serviceDivisions as fallbackDivisions } from '../data/services/divisions.js';
import { productFromRow, courseFromRow, appFromRow, serviceFromRow, divisionFromRow } from './mappers.js';

const CACHE_KEY = 'yusuf-catalog-v4'; // v4: SEO fields, About section and FAQ

export { productFromRow, courseFromRow, appFromRow, serviceFromRow, divisionFromRow } from './mappers.js';

const LISTS = ['products', 'courses', 'apps', 'services', 'divisions'];

function readCache() {
  try {
    const cached = JSON.parse(window.localStorage.getItem(CACHE_KEY));
    if (LISTS.every(list => Array.isArray(cached?.[list]))) return cached;
  } catch { /* ignore a broken cache */ }
  return null;
}

const cached = typeof window !== 'undefined' ? readCache() : null;
let state = {
  products: cached?.products || fallbackProducts,
  courses: cached?.courses || fallbackCourses,
  apps: cached?.apps || fallbackApps,
  services: cached?.services || fallbackServices,
  divisions: cached?.divisions || fallbackDivisions,
  source: cached ? 'cache' : 'fallback',
  settled: !supabase, // true once the live fetch has finished (or there is nothing to fetch)
};
const listeners = new Set();
const emit = () => listeners.forEach(listener => listener());

export async function refreshCatalog() {
  if (!supabase) return;
  try {
    const load = table => supabase.from(table).select('*').eq('status', 'published').order('sort_order').order('created_at');
    const results = await Promise.all([load('products'), load('courses'), load('apps'), load('services'), supabase.from('service_divisions').select('*').order('sort_order').order('name')]);
    const failed = results.find(result => result.error);
    if (failed) throw failed.error;
    const [productsRes, coursesRes, appsRes, servicesRes, divisionsRes] = results;
    const next = {
      products: productsRes.data.map(productFromRow), courses: coursesRes.data.map(courseFromRow),
      apps: appsRes.data.map(appFromRow), services: servicesRes.data.map(serviceFromRow),
      divisions: divisionsRes.data.map(divisionFromRow),
    };
    state = { ...next, source: 'live', settled: true };
    try { window.localStorage.setItem(CACHE_KEY, JSON.stringify(next)); } catch { /* storage full or blocked */ }
  } catch (error) {
    console.warn('Catalog: using offline copy, Supabase request failed.', error?.message || error);
    state = { ...state, settled: true };
  }
  emit();
}

if (typeof window !== 'undefined') refreshCatalog();

export const getCatalog = () => state;
const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener); };
export const useCatalog = () => useSyncExternalStore(subscribe, getCatalog);
