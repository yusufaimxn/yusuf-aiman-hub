// Runs after `vite build`. The hub is a single-page app, so without this every URL would serve the same empty page.
// For each public route it writes an HTML file with:
//   - its own title, description, canonical URL, share tags and structured data (Product/Course/Service, FAQ, breadcrumbs);
//   - the page's text inside #root (heading, description, the About section and FAQ written in the admin, links to
//     related pages), so search engines and link previews read the content without running JavaScript. The app
//     replaces it with the full page as soon as it starts, with the same text (both use src/lib/content.js).
// Then it writes sitemap.xml and robots.txt, and tells Bing and other IndexNow engines about pages changed lately.
// vercel.json has cleanUrls on, so /courses serves dist/courses.html; unknown paths still fall back to index.html.
//
// The catalog comes from Supabase (published rows, read with the publishable key, the same as the app).
// If Supabase can't be reached, it uses the bundled data in src/data, so the build never fails on it.
// The admin rebuilds the hub after a live item changes (Edge Function site-deploy + a Vercel Deploy Hook).
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SITE_NAME, SITE_URL, PAGE_SEO, resourceDescription, courseDescription, appDescription, serviceDescription,
  resourceTitle, courseTitle, appTitle, serviceTitle,
} from '../src/data/seo.js';
import { faqs } from '../src/data/faqs.js';
import { productFromRow, courseFromRow, appFromRow, serviceFromRow, divisionFromRow } from '../src/lib/mappers.js';
import { renderContent, catalogResolver, faqList, escapeHtml } from '../src/lib/content.js';
import { products as fallbackProducts } from '../src/data/catalog/products.js';
import { courses as fallbackCourses } from '../src/data/catalog/courses.js';
import { applications as fallbackApps } from '../src/data/catalog/applications.js';
import { services as fallbackServices } from '../src/data/services/services.js';
import { serviceDivisions as fallbackDivisions } from '../src/data/services/divisions.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const PORTFOLIO_URL = 'https://www.yusufaiman.me';
const OG_IMAGE = `${SITE_URL}/og-image.png`;
const INDEXNOW_KEY = 'fdbdca60d85c3bdcd0da2fe6ed0e2973'; // public by design; the same key is served at /<key>.txt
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
    const withDate = map => row => ({ ...map(row), updated: (row.updated_at || row.created_at || '').slice(0, 10) || undefined });
    return {
      source: 'supabase',
      products: products.map(withDate(productFromRow)),
      courses: courses.map(withDate(courseFromRow)),
      apps: apps.map(withDate(appFromRow)),
      services: services.map(withDate(serviceFromRow)),
      divisions: divisions.map(divisionFromRow),
    };
  } catch (error) {
    console.warn(`prerender: Supabase unavailable (${error.message}); using the bundled catalog.`);
    return fallback;
  }
}

// ---- html helpers ----
const attr = escapeHtml;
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
const money = (value, currency = 'MYR') => `${currency === 'MYR' ? 'RM' : `${currency} `}${Number(value).toLocaleString('en-MY', { maximumFractionDigits: 2 })}`;
const priceLabel = item => (item.price > 0 ? money(item.price, item.currency) : item.fileUrl ? 'Free' : 'Coming soon');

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

// ---- page text inside #root (replaced by the app when it starts) ----
const LOGO = '<img src="/logo.png" alt="Yusuf Aiman" width="36" height="36" />';
const SHELL_TOP = `<header class="site-header"><div class="container header-inner"><a href="/" class="brand" aria-label="Yusuf Aiman home">${LOGO}<span><strong>yusufaimxn</strong><small>Technology, Made Understandable.</small></span></a></div></header><main>`;
const SHELL_BOTTOM = `</main><footer class="footer"><div class="container footer-grid"><div><h4>Explore</h4><a href="/resources">Resources</a> <a href="/courses">Courses</a> <a href="/apps">Apps</a> <a href="/services">Services</a></div><div><h4>Help</h4><a href="/faq">FAQ</a> <a href="/contact">Contact</a> <a href="${PORTFOLIO_URL}">Portfolio</a></div></div></footer>`;

const crumbsHtml = items => `<nav class="breadcrumbs" aria-label="Breadcrumb">${items.map(([name, path], i) => (i === items.length - 1 ? `<strong>${attr(name)}</strong>` : `<a href="${attr(path)}">${attr(name)}</a><span>›</span>`)).join('')}</nav>`;
const linkList = (title, entries) => (entries.length ? `<section class="section"><div class="container"><h2>${attr(title)}</h2><ul>${entries.map(([label, path, text]) => `<li><a href="${attr(path)}">${attr(label)}</a>${text ? ` — ${attr(clip(text, 140))}` : ''}</li>`).join('')}</ul></div></section>` : '');
const listBlock = (title, text) => (text?.length ? `<section class="section"><div class="container"><h2>${attr(title)}</h2><ul>${text.map(t => `<li>${attr(t)}</li>`).join('')}</ul></div></section>` : '');

function detailBody({ crumbs, eyebrow, h1, lede, price, aboutHtml, aboutEyebrow, faq, extra = '', related = [], relatedTitle = 'Related' }) {
  return SHELL_TOP
    + `<section class="detail-hero"><div class="container">${crumbsHtml(crumbs)}<span class="eyebrow">${attr(eyebrow)}</span><h1>${attr(h1)}</h1>`
    + `${lede ? `<p class="detail-lede">${attr(lede)}</p>` : ''}${price ? `<p class="detail-price">${attr(price)}</p>` : ''}</div></section>`
    + extra
    + (aboutHtml ? `<section class="section item-about-section"><div class="container item-about"><span class="eyebrow">${attr(aboutEyebrow)}</span><div class="item-prose">${aboutHtml}</div></div></section>` : '')
    + (faq.length ? `<section class="section item-faq-section"><div class="container"><h2>Questions people ask.</h2><div class="faq-list item-faq-list">${faq.map((f, i) => `<details class="faq-item item-faq"${i === 0 ? ' open' : ''}><summary><span>${String(i + 1).padStart(2, '0')}</span><b>${attr(f.q)}</b></summary><div class="faq-answer">${f.a.split(/\n\s*\n/).map(p => `<p>${attr(p)}</p>`).join('')}</div></details>`).join('')}</div></div></section>` : '')
    + linkList(relatedTitle, related)
    + SHELL_BOTTOM;
}

const listBody = ({ h1, text, sections }) => SHELL_TOP
  + `<section class="sf-hero"><div class="container sf-hero-inner"><div><h1>${attr(h1)}</h1>${text ? `<p>${attr(text)}</p>` : ''}</div></div></section>`
  + sections.map(([title, entries]) => linkList(title, entries)).join('')
  + SHELL_BOTTOM;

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
const faqSchema = list => (list.length ? { '@type': 'FAQPage', mainEntity: list.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) } : null);
const keywordsOf = (item, extra = []) => [item.focusKeyword, ...extra].filter(Boolean).join(', ') || undefined;

// ---- routes ----
function buildRoutes(c) {
  const resolve = catalogResolver(c);
  const about = item => renderContent(item.content, { resolve }).html;
  const divisionSlug = id => c.divisions.find(d => d.id === id)?.slug || id;
  const servicePath = s => `/services/${divisionSlug(s.division)}/${s.slug}`;
  const listed = list => list.filter(item => !item.noindex);
  const routes = [];
  const add = (route, priority, changefreq = 'weekly') => routes.push({ ...route, priority, changefreq });

  const resourceLinks = listed(c.products).map(p => [p.title, `/resources/${p.slug}`, p.description]);
  const courseLinks = listed(c.courses).map(x => [x.title, `/courses/${x.slug}`, x.description]);
  const appLinks = listed(c.apps).map(x => [x.name, `/apps/${x.slug}`, x.description]);
  const serviceLinks = listed(c.services).map(s => [s.name, servicePath(s), s.shortDescription]);

  add({
    path: '/', title: PAGE_SEO.resources.title, description: PAGE_SEO.resources.description,
    body: listBody({ h1: 'Technology resources, made understandable', text: PAGE_SEO.resources.description, sections: [['Resources', resourceLinks], ['Courses', courseLinks], ['Apps', appLinks], ['Services', serviceLinks]] }),
    schema: [
      { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: SITE_NAME, url: `${SITE_URL}/`, description: PAGE_SEO.resources.description, publisher, inLanguage: 'en',
        potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/search?q={search_term_string}` }, 'query-input': 'required name=search_term_string' } },
      { ...person, sameAs: [PORTFOLIO_URL], jobTitle: 'Software Engineer' },
      itemList('Resources', resourceLinks),
    ],
  }, '1.0', 'daily');

  add({ path: '/courses', ...PAGE_SEO.courses, body: listBody({ h1: 'Technology courses', text: PAGE_SEO.courses.description, sections: [['Courses', courseLinks]] }), schema: [crumbs([['Home', '/'], ['Courses', '/courses']]), itemList('Courses', courseLinks)] }, '0.8');
  add({ path: '/apps', ...PAGE_SEO.apps, body: listBody({ h1: 'Apps and tools', text: PAGE_SEO.apps.description, sections: [['Apps', appLinks]] }), schema: [crumbs([['Home', '/'], ['Apps', '/apps']]), itemList('Apps', appLinks)] }, '0.8');
  add({
    path: '/services', ...PAGE_SEO.services,
    body: listBody({ h1: 'Website, app and software development services in Malaysia', text: PAGE_SEO.services.description, sections: c.divisions.map(d => [d.name, serviceLinks.filter((_, i) => listed(c.services)[i].division === d.id)]) }),
    schema: [crumbs([['Home', '/'], ['Services', '/services']]), itemList('Services', serviceLinks)],
  }, '0.9');

  for (const d of c.divisions) {
    const list = listed(c.services).filter(s => s.division === d.id);
    if (!list.length) continue;
    const links = list.map(s => [s.name, servicePath(s), s.shortDescription]);
    add({
      path: `/services/${d.slug}`, title: `${d.name} Services in Malaysia`, description: d.description || `${d.name} services by Yusuf Aiman.`,
      body: listBody({ h1: `${d.name} services in Malaysia`, text: d.description, sections: [[d.name, links]] }),
      schema: [crumbs([['Home', '/'], ['Services', '/services'], [d.name, `/services/${d.slug}`]]), itemList(d.name, links)],
    }, '0.8');
  }

  for (const p of c.products) {
    const path = `/resources/${p.slug}`;
    const faq = faqList(p.faqs);
    const related = listed(c.products).filter(x => x.slug !== p.slug && x.category === p.category).slice(0, 6).map(x => [x.title, `/resources/${x.slug}`, x.description]);
    add({
      path, title: resourceTitle(p), description: resourceDescription(p), image: p.coverImage, type: 'article', updated: p.updated, noindex: p.noindex,
      body: detailBody({ crumbs: [['Resources', '/resources'], [p.category, '/resources'], [p.title, path]], eyebrow: `${p.category} / ${p.type}`, h1: p.title, lede: p.description, price: priceLabel(p), aboutHtml: about(p), aboutEyebrow: `About this ${String(p.type || 'resource').toLowerCase()}`, faq, related, relatedTitle: `More ${p.category}` }),
      schema: [
        { '@type': p.type === 'Ebook' ? 'Book' : 'CreativeWork', name: p.title, description: p.description, url: SITE_URL + path, image: absolute(p.coverImage), genre: p.category, keywords: keywordsOf(p, p.tags || []), author: publisher, publisher, inLanguage: 'en', offers: offer(p.price, p.currency, SITE_URL + path), isAccessibleForFree: p.price === undefined || p.price === 0 },
        crumbs([['Home', '/'], ['Resources', '/'], [p.title, path]]),
        faqSchema(faq),
      ],
    }, '0.7');
  }

  for (const x of c.courses) {
    const path = `/courses/${x.slug}`;
    const faq = faqList(x.faqs);
    const related = listed(c.courses).filter(o => o.slug !== x.slug).slice(0, 6).map(o => [o.title, `/courses/${o.slug}`, o.description]);
    add({
      path, title: courseTitle(x), description: courseDescription(x), image: x.coverImage, updated: x.updated, noindex: x.noindex,
      body: detailBody({ crumbs: [['Courses', '/courses'], [x.level, '/courses'], [x.title, path]], eyebrow: `Course / ${x.level}`, h1: x.title, lede: x.description, price: x.price > 0 ? money(x.price, x.currency) : 'Free', extra: listBlock('What you will learn', x.topics), aboutHtml: about(x), aboutEyebrow: 'About this course', faq, related, relatedTitle: 'More courses' }),
      schema: [
        { '@type': 'Course', name: x.title, description: x.description, url: SITE_URL + path, image: absolute(x.coverImage), educationalLevel: x.level, about: x.topics?.length ? x.topics : undefined, keywords: keywordsOf(x), provider: { '@type': 'Person', name: 'Yusuf Aiman', sameAs: PORTFOLIO_URL }, inLanguage: 'en', offers: offer(x.price, x.currency, SITE_URL + path), isAccessibleForFree: x.price === undefined || x.price === 0 },
        crumbs([['Home', '/'], ['Courses', '/courses'], [x.title, path]]),
        faqSchema(faq),
      ],
    }, '0.7');
  }

  for (const a of c.apps) {
    const path = `/apps/${a.slug}`;
    const faq = faqList(a.faqs);
    const related = listed(c.apps).filter(o => o.slug !== a.slug && o.category === a.category).slice(0, 6).map(o => [o.name, `/apps/${o.slug}`, o.description]);
    add({
      path, title: appTitle(a), description: appDescription(a), image: a.logo, updated: a.updated, noindex: a.noindex,
      body: detailBody({ crumbs: [['Apps', '/apps'], [a.category, '/apps'], [a.name, path]], eyebrow: `App / ${a.category}`, h1: a.name, lede: a.description, price: a.status === 'available' && a.downloadUrl ? 'Available' : 'Coming soon', aboutHtml: about(a), aboutEyebrow: 'About this app', faq, related, relatedTitle: `More in ${a.category}` }),
      schema: [
        { '@type': 'SoftwareApplication', name: a.name, description: a.description, url: SITE_URL + path, image: absolute(a.logo), applicationCategory: a.category, keywords: keywordsOf(a), author: publisher, downloadUrl: a.downloadUrl || undefined },
        crumbs([['Home', '/'], ['Apps', '/apps'], [a.name, path]]),
        faqSchema(faq),
      ],
    }, '0.6');
  }

  for (const s of c.services) {
    const d = c.divisions.find(entry => entry.id === s.division);
    const path = servicePath(s);
    const faq = faqList(s.faqs);
    const related = (s.relatedServices || []).map(code => c.services.find(o => o.code === code)).filter(o => o && !o.noindex).map(o => [o.name, servicePath(o), o.shortDescription]);
    add({
      path, title: serviceTitle(s), description: serviceDescription(s), image: s.coverImage, updated: s.updated, noindex: s.noindex,
      body: detailBody({
        crumbs: [['Services', '/services'], ...(d ? [[d.name, `/services/${d.slug}`]] : []), [s.name, path]], eyebrow: `${s.code || 'Service'} / ${d?.name || 'Services'}`, h1: s.name, lede: s.shortDescription,
        price: s.priceFrom > 0 ? `From ${money(s.priceFrom, s.currency)}` : '',
        extra: (s.overview ? `<section class="section"><div class="container"><h2>What this service does.</h2><p>${attr(s.overview)}</p></div></section>` : '')
          + listBlock('What we can build', s.capabilities) + listBlock('What you may receive', s.deliverables) + listBlock('Who this is for', s.suitableFor) + listBlock('Things to clarify early', s.scopeConsiderations),
        aboutHtml: about(s), aboutEyebrow: 'In detail', faq, related, relatedTitle: 'Related services',
      }),
      schema: [
        { '@type': 'Service', name: s.name, description: s.overview || s.shortDescription, url: SITE_URL + path, image: absolute(s.coverImage), serviceType: d?.name, keywords: keywordsOf(s), provider: { '@type': 'Person', name: 'Yusuf Aiman', url: PORTFOLIO_URL }, areaServed: { '@type': 'Country', name: 'Malaysia' },
          offers: s.priceFrom > 0 ? { '@type': 'Offer', priceCurrency: s.currency || 'MYR', priceSpecification: { '@type': 'PriceSpecification', minPrice: s.priceFrom.toFixed(2), priceCurrency: s.currency || 'MYR' } } : undefined },
        crumbs([['Home', '/'], ['Services', '/services'], ...(d ? [[d.name, `/services/${d.slug}`]] : []), [s.name, path]]),
        faqSchema(faq),
      ],
    }, '0.8');
  }

  add({
    path: '/faq', ...PAGE_SEO.faq,
    body: SHELL_TOP + `<section class="section"><div class="container"><h1>Questions that often come up.</h1><div class="faq-list">${faqs.map(([q, a]) => `<div class="faq-item"><h2>${attr(q)}</h2><div class="faq-answer"><p>${attr(a)}</p></div></div>`).join('')}</div></div></section>` + SHELL_BOTTOM,
    schema: [{ '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }, crumbs([['Home', '/'], ['FAQ', '/faq']])],
  }, '0.5', 'monthly');
  add({ path: '/contact', ...PAGE_SEO.contact, schema: [{ '@type': 'ContactPage', name: PAGE_SEO.contact.title, url: `${SITE_URL}/contact`, about: publisher }, crumbs([['Home', '/'], ['Contact', '/contact']])] }, '0.5', 'monthly');

  // Reachable but kept out of search results.
  // The privacy policy and terms (src/data/privacy.js, terms.js) are indexed; the search page is not.
  add(PAGE_SEO.privacy, null);
  add(PAGE_SEO.terms, null);
  add({ ...PAGE_SEO.search, noindex: true }, null);
  return routes;
}

// ---- IndexNow: Bing, Yandex and others crawl pages changed in the last two days (production builds only) ----
async function pingIndexNow(routes) {
  if (process.env.VERCEL_ENV !== 'production') return 'skipped (not a production build)';
  const since = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
  const urls = routes.filter(r => !r.noindex && r.updated && r.updated >= since).map(r => SITE_URL + r.path).slice(0, 1000);
  if (!urls.length) return 'nothing changed lately';
  try {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ host: new URL(SITE_URL).host, key: INDEXNOW_KEY, keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`, urlList: urls }),
    });
    return `${urls.length} URL${urls.length === 1 ? '' : 's'} sent (${res.status})`;
  } catch (error) {
    return `failed (${error.message})`;
  }
}

// ---- write ----
const template = await readFile(join(dist, 'index.html'), 'utf8');
const block = /<!--seo:start[\s\S]*?<!--seo:end-->/;
// The page text sits between markers, so running this again on an already prerendered dist/ replaces it cleanly.
const rootDiv = /<div id="root">(?:<!--page:start-->[\s\S]*?<!--page:end-->)?<\/div>/;
if (!block.test(template)) throw new Error('prerender: index.html has no <!--seo:start--> … <!--seo:end--> block.');
if (!rootDiv.test(template)) throw new Error('prerender: index.html has no <div id="root"></div>.');

const catalog = await loadCatalog();
const routes = buildRoutes(catalog);
const seen = new Set();
for (const route of routes) {
  if (seen.has(route.path)) continue;
  seen.add(route.path);
  // The markers stay in the output, so running this again on an already prerendered dist/ still works.
  const html = template
    .replace(block, () => `<!--seo:start-->\n${head(route)}\n    <!--seo:end-->`)
    .replace(rootDiv, () => `<div id="root">${route.body ? `<!--page:start-->${route.body}<!--page:end-->` : ''}</div>`);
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

console.log(`prerender: ${seen.size} pages (${indexed.length} in sitemap) from ${catalog.source}. IndexNow: ${await pingIndexNow(indexed)}.`);
