// Runs after `vite build`. The hub is a single-page app, so without this every URL would serve the same <head>.
// For each public route it writes an HTML file with its own title, description, canonical URL, share tags and
// structured data, then writes sitemap.xml and robots.txt. vercel.json has cleanUrls on, so /courses serves
// dist/courses.html; unknown paths still fall back to index.html.
//
// The catalog comes from Supabase (published rows, read with the publishable key, the same as the app).
// If Supabase can't be reached, it uses the bundled data in src/data, so the build never fails on it.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_NAME, SITE_URL, PAGE_SEO, resourceDescription, courseDescription, appDescription } from '../src/data/seo.js';
import { faqs } from '../src/data/faqs.js';
import { products as fallbackProducts } from '../src/data/catalog/products.js';
import { courses as fallbackCourses } from '../src/data/catalog/courses.js';
import { applications as fallbackApps } from '../src/data/catalog/applications.js';
import { services as fallbackServices } from '../src/data/services/services.js';
import { serviceDivisions as fallbackDivisions } from '../src/data/services/divisions.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const PORTFOLIO_URL = 'https://www.yusufaiman.me';
const OG_IMAGE = `${SITE_URL}/og-image.png`;
const today = new Date().toISOString().slice(0, 10);

// ---- environment: Vercel provides process.env; locally read .env ----
async function env(name) {
  if (process.env[name]) return process.env[name];
  try {
    const text = await readFile(join(root, '.env'), 'utf8');
    return text.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1].trim().replace(/^["']|["']$/g, '');
  } catch { return undefined; }
}

// ---- catalog ----
async function loadCatalog() {
  const url = await env('VITE_SUPABASE_URL');
  const key = await env('VITE_SUPABASE_PUBLISHABLE_KEY');
  const fallback = {
    products: fallbackProducts, courses: fallbackCourses, apps: fallbackApps,
    services: fallbackServices, divisions: fallbackDivisions, source: 'fallback',
  };
  if (!url || !key) return fallback;
  const get = async path => {
    const res = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  try {
    const published = table => get(`${table}?select=*&status=eq.published&order=sort_order,created_at`);
    const [products, courses, apps, services, divisions] = await Promise.all([
      published('products'), published('courses'), published('apps'), published('services'), get('service_divisions?select=*&order=sort_order,name'),
    ]);
    const updated = row => (row.updated_at || row.created_at || '').slice(0, 10) || undefined;
    return {
      source: 'supabase',
      products: products.map(r => ({ slug: r.slug, title: r.title, type: r.type, category: r.category, description: r.description, coverImage: r.cover_url, price: r.price == null ? undefined : Number(r.price), currency: r.currency || 'MYR', tags: r.tags || [], updated: updated(r) })),
      courses: courses.map(r => ({ slug: r.slug, title: r.title, level: r.level, description: r.description, coverImage: r.cover_url, price: r.price == null ? undefined : Number(r.price), currency: r.currency || 'MYR', topics: r.topics || [], updated: updated(r) })),
      apps: apps.map(r => ({ slug: r.slug, name: r.name, category: r.category, description: r.description, logo: r.logo_url, downloadUrl: r.app_url, updated: updated(r) })),
      services: services.map(r => ({ slug: r.slug, division: r.division, name: r.name, shortDescription: r.short_description, overview: r.overview, coverImage: r.cover_url, priceFrom: r.price_from == null ? undefined : Number(r.price_from), currency: r.currency || 'MYR', updated: updated(r) })),
      divisions: divisions.map(r => ({ id: r.id, slug: r.slug, name: r.name, description: r.description, updated: updated(r) })),
    };
  } catch (error) {
    console.warn(`prerender: Supabase unavailable (${error.message}); using the bundled catalog.`);
    return fallback;
  }
}

// ---- html helpers ----
const attr = value => String(value ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const clip = (text = '', max = 160) => {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 80 ? cut.lastIndexOf(' ') : cut.length).replace(/[,.;:\s]+$/, '')}…`;
};
const fullTitle = title => (title.includes('|') ? title : `${title} | ${SITE_NAME}`);
// Absolute and percent-encoded (some uploaded file names contain spaces).
const absolute = src => (!src ? undefined : encodeURI(decodeURI(/^https?:\/\//.test(src) ? src : `${SITE_URL}${src.startsWith('/') ? '' : '/'}${src}`)));
const json = data => JSON.stringify(data).replace(/</g, '\\u003c');

function head({ path, title, description, image, type = 'website', noindex = false, schema = [] }) {
  const url = SITE_URL + (path === '/' ? '/' : path);
  const t = fullTitle(title);
  const d = clip(description);
  const img = absolute(image) || OG_IMAGE;
  return [
    `<title>${attr(t)}</title>`,
    `<meta name="description" content="${attr(d)}" />`,
    noindex ? '<meta name="robots" content="noindex, follow" />' : '<meta name="robots" content="index, follow, max-image-preview:large" />',
    `<link rel="canonical" href="${attr(url)}" />`,
    `<meta property="og:type" content="${type}" />`,
    `<meta property="og:site_name" content="${attr(SITE_NAME)}" />`,
    '<meta property="og:locale" content="en_MY" />',
    `<meta property="og:title" content="${attr(t)}" />`,
    `<meta property="og:description" content="${attr(d)}" />`,
    `<meta property="og:url" content="${attr(url)}" />`,
    `<meta property="og:image" content="${attr(img)}" />`,
    `<meta property="og:image:alt" content="${attr(t)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${attr(t)}" />`,
    `<meta name="twitter:description" content="${attr(d)}" />`,
    `<meta name="twitter:image" content="${attr(img)}" />`,
    ...schema.filter(Boolean).map(item => `<script type="application/ld+json">${json({ '@context': 'https://schema.org', ...item })}</script>`),
  ].map(line => `    ${line}`).join('\n');
}

// ---- structured data ----
const person = { '@type': 'Person', '@id': `${PORTFOLIO_URL}/#person`, name: 'Yusuf Aiman', url: PORTFOLIO_URL, image: `${SITE_URL}/logo.png` };
const publisher = { '@id': `${PORTFOLIO_URL}/#person` };
const crumbs = items => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE_URL + (path === '/' ? '/' : path) })),
});
const offer = (price, currency, url) => (price === undefined ? undefined : {
  '@type': 'Offer', price: price.toFixed(2), priceCurrency: currency || 'MYR', availability: 'https://schema.org/InStock', url,
});
const itemList = (name, entries) => ({
  '@type': 'ItemList', name,
  itemListElement: entries.map(([label, path], i) => ({ '@type': 'ListItem', position: i + 1, name: label, url: SITE_URL + path })),
});

// ---- routes ----
function buildRoutes(c) {
  const divisionSlug = id => c.divisions.find(d => d.id === id)?.slug || id;
  const servicePath = s => `/services/${divisionSlug(s.division)}/${s.slug}`;
  const routes = [];
  const add = (route, priority, changefreq = 'weekly') => routes.push({ ...route, priority, changefreq });

  add({
    path: '/', title: PAGE_SEO.resources.title, description: PAGE_SEO.resources.description,
    schema: [
      { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: SITE_NAME, url: `${SITE_URL}/`, description: PAGE_SEO.resources.description, publisher, inLanguage: 'en',
        potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/search?q={search_term_string}` }, 'query-input': 'required name=search_term_string' } },
      { ...person, sameAs: [PORTFOLIO_URL], jobTitle: 'Software Engineer' },
      itemList('Resources', c.products.map(p => [p.title, `/resources/${p.slug}`])),
    ],
  }, '1.0', 'daily');

  add({ path: '/courses', ...PAGE_SEO.courses, schema: [crumbs([['Home', '/'], ['Courses', '/courses']]), itemList('Courses', c.courses.map(x => [x.title, `/courses/${x.slug}`]))] }, '0.8');
  add({ path: '/apps', ...PAGE_SEO.apps, schema: [crumbs([['Home', '/'], ['Apps', '/apps']]), itemList('Apps', c.apps.map(x => [x.name, `/apps/${x.slug}`]))] }, '0.8');
  add({ path: '/services', ...PAGE_SEO.services, schema: [crumbs([['Home', '/'], ['Services', '/services']]), itemList('Services', c.services.map(s => [s.name, servicePath(s)]))] }, '0.9');

  for (const d of c.divisions) {
    const list = c.services.filter(s => s.division === d.id);
    if (!list.length) continue;
    add({
      path: `/services/${d.slug}`, title: `${d.name} Services in Malaysia`, description: d.description || `${d.name} services by Yusuf Aiman.`,
      schema: [crumbs([['Home', '/'], ['Services', '/services'], [d.name, `/services/${d.slug}`]]), itemList(d.name, list.map(s => [s.name, servicePath(s)]))],
    }, '0.8');
  }

  for (const p of c.products) {
    const path = `/resources/${p.slug}`;
    add({
      path, title: p.title, description: resourceDescription(p), image: p.coverImage, type: 'article', updated: p.updated,
      schema: [
        { '@type': p.type === 'Ebook' ? 'Book' : 'CreativeWork', name: p.title, description: p.description, url: SITE_URL + path, image: absolute(p.coverImage), genre: p.category, keywords: (p.tags || []).join(', ') || undefined, author: publisher, publisher, inLanguage: 'en', offers: offer(p.price, p.currency, SITE_URL + path), isAccessibleForFree: p.price === undefined || p.price === 0 },
        crumbs([['Home', '/'], ['Resources', '/'], [p.title, path]]),
      ],
    }, '0.7');
  }

  for (const x of c.courses) {
    const path = `/courses/${x.slug}`;
    add({
      path, title: x.title, description: courseDescription(x), image: x.coverImage, updated: x.updated,
      schema: [
        { '@type': 'Course', name: x.title, description: x.description, url: SITE_URL + path, image: absolute(x.coverImage), educationalLevel: x.level, about: x.topics?.length ? x.topics : undefined, provider: { '@type': 'Person', name: 'Yusuf Aiman', sameAs: PORTFOLIO_URL }, inLanguage: 'en', offers: offer(x.price, x.currency, SITE_URL + path), isAccessibleForFree: x.price === undefined || x.price === 0 },
        crumbs([['Home', '/'], ['Courses', '/courses'], [x.title, path]]),
      ],
    }, '0.7');
  }

  for (const a of c.apps) {
    const path = `/apps/${a.slug}`;
    add({
      path, title: a.name, description: appDescription(a), image: a.logo, updated: a.updated,
      schema: [
        { '@type': 'SoftwareApplication', name: a.name, description: a.description, url: SITE_URL + path, image: absolute(a.logo), applicationCategory: a.category, author: publisher, downloadUrl: a.downloadUrl || undefined },
        crumbs([['Home', '/'], ['Apps', '/apps'], [a.name, path]]),
      ],
    }, '0.6');
  }

  for (const s of c.services) {
    const d = c.divisions.find(entry => entry.id === s.division);
    const path = servicePath(s);
    add({
      path, title: `${s.name} in Malaysia`, description: s.shortDescription && s.overview ? `${s.shortDescription} ${s.overview}` : (s.shortDescription || s.overview), image: s.coverImage, updated: s.updated,
      schema: [
        { '@type': 'Service', name: s.name, description: s.overview || s.shortDescription, url: SITE_URL + path, image: absolute(s.coverImage), serviceType: d?.name, provider: { '@type': 'Person', name: 'Yusuf Aiman', url: PORTFOLIO_URL }, areaServed: { '@type': 'Country', name: 'Malaysia' },
          offers: s.priceFrom > 0 ? { '@type': 'Offer', priceCurrency: s.currency || 'MYR', priceSpecification: { '@type': 'PriceSpecification', minPrice: s.priceFrom.toFixed(2), priceCurrency: s.currency || 'MYR' } } : undefined },
        crumbs([['Home', '/'], ['Services', '/services'], ...(d ? [[d.name, `/services/${d.slug}`]] : []), [s.name, path]]),
      ],
    }, '0.8');
  }

  add({
    path: '/faq', ...PAGE_SEO.faq,
    schema: [{ '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }, crumbs([['Home', '/'], ['FAQ', '/faq']])],
  }, '0.5', 'monthly');
  add({ path: '/contact', ...PAGE_SEO.contact, schema: [{ '@type': 'ContactPage', name: PAGE_SEO.contact.title, url: `${SITE_URL}/contact`, about: publisher }, crumbs([['Home', '/'], ['Contact', '/contact']])] }, '0.5', 'monthly');

  // Reachable but kept out of search results.
  for (const key of ['search', 'privacy', 'terms']) add({ ...PAGE_SEO[key], noindex: true }, null);
  return routes;
}

// ---- write ----
const template = await readFile(join(dist, 'index.html'), 'utf8');
const block = /<!--seo:start[\s\S]*?<!--seo:end-->/;
if (!block.test(template)) throw new Error('prerender: index.html has no <!--seo:start--> … <!--seo:end--> block.');

const catalog = await loadCatalog();
const routes = buildRoutes(catalog);
const seen = new Set();
for (const route of routes) {
  if (seen.has(route.path)) continue;
  seen.add(route.path);
  // The markers stay in the output, so running this again on an already prerendered dist/ still works.
  const html = template.replace(block, () => `<!--seo:start-->\n${head(route)}\n    <!--seo:end-->`);
  const file = route.path === '/' ? join(dist, 'index.html') : join(dist, `${route.path.slice(1)}.html`);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
}

const indexed = routes.filter(r => !r.noindex);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexed.map(r => `  <url><loc>${attr(SITE_URL + r.path)}</loc><lastmod>${r.updated || today}</lastmod><changefreq>${r.changefreq}</changefreq><priority>${r.priority}</priority></url>`).join('\n')}
</urlset>
`;
await writeFile(join(dist, 'sitemap.xml'), sitemap);
await writeFile(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);

console.log(`prerender: ${seen.size} pages (${indexed.length} in sitemap) from ${catalog.source}.`);
