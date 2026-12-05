# Architecture

## Stack

| Layer | Choice | Notes |
| --- | --- | --- |
| UI | React (`latest`), one entry file `src/main.jsx` | No framework router; see Routing |
| Build | Vite (rolldown) | `npm run build` writes `dist/` |
| Styling | Plain CSS, tokens in `src/styles.css` | The admin app keeps a copy for its previews |
| Motion | `motion/react` | Card entrances only |
| Data | Supabase via `@supabase/supabase-js` | Postgres and Storage (read-only here; writes happen in the admin app) |
| Hosting | Vercel | SPA rewrite plus redirects from `/admin` (`vercel.json`) |

## File map

```
index.html                 Meta tags, theme bootstrap script, #root
vercel.json                SPA rewrite (/(.*) -> /index.html), redirects /admin(/*) -> admin.yusufaiman.me
src/
  main.jsx                 Public site: router, pages, cards, header, share, search
  styles.css               Design tokens + all public styles
  ui/shared.jsx            Icon set, ThemeToggle, formatPrice, getPricing
  lib/supabase.js          Supabase client, or null when env vars are missing
  lib/catalog.js           Catalog store (live data + offline fallback), row mappers
  data/catalog/*.js        Bundled fallback: products, courses, applications
  data/services/*.js       Bundled fallback: services, divisions (service categories)
scripts/generate-seed.mjs  Builds ../ADMIN-YUSUF-AIMAN/supabase/seed.sql from src/data
public/                    logo.png, app icons, free resource covers and PDFs
```

## Routing

`App()` in `src/main.jsx` reads `window.location.pathname` once per page load. Links between pages are normal `<a href>` full loads. The exception is the home page: it changes the URL with `history.pushState` and `replaceState` when you switch sections or filters, and listens to `popstate` so Back and Forward work.

| Path | Renders |
| --- | --- |
| `/`, `/resources` | Home, Resources section (`/resources` is rewritten to `/`) |
| `/courses`, `/apps`, `/services` | Home, that section |
| `/services/:division` | Home, Services section filtered to that category |
| `/resources/:slug` | Resource detail |
| `/courses/:slug` | Course detail |
| `/apps/:slug` | App detail |
| `/services/:division/:slug` | Service detail |
| `/search?q=` | Search results across all four sections |
| `/contact`, `/faq`, `/privacy-policy`, `/terms` | Static pages |
| `/products`, `/products/:slug` | Legacy, redirects to `/resources…` |
| `/#courses`, `/#catalog`, `/about` | Legacy, mapped to the courses section, the catalog, or home |
| `/admin`, `/admin/*` | Redirect to `https://admin.yusufaiman.me` (see [admin.md](admin.md)) |
| anything else | Home |

Detail routes wait for the live catalog (`settled`) before giving up. This lets an item added in the admin that is not yet in the offline copy still open. If the item is truly missing, the route falls back to its section on the home page.

Old service category slugs are aliased in `SERVICE_ALIASES`: `web`, `desktop` and `mobile`.

## Data flow

```
          ┌────────────── first paint ──────────────┐
page load │ localStorage "yusuf-catalog-v3"         │  ← last good live copy
          │   or bundled src/data/** fallback       │  ← if no cache yet
          └────────────────────┬────────────────────┘
                               │ refreshCatalog()
                               ▼
            Supabase REST (publishable key, RLS: published rows only)
            products · courses · apps · services (status = published)
            service_divisions (all)
                               │ success → map rows → save cache → emit
                               │ failure → keep current copy, settled = true
                               ▼
                 useCatalog() (useSyncExternalStore) → every page re-renders
```

- **Row mappers** convert database columns to the shapes the UI uses, and are copied into the admin app (`src/lib/mappers.js`) for its previews:
  - `productFromRow`, `courseFromRow`, `appFromRow`, `serviceFromRow`, `divisionFromRow`.
  - Example: `cover_url` becomes `coverImage`. For apps, `availability` becomes `status` and `app_url` becomes `downloadUrl`.
- **`getCatalog()`** reads the same state outside React, for helpers such as `servicePath()` and `divisionLabel()`.
- **Offline behaviour**: the site renders without Supabase. If the env vars are missing, or the free project is paused, visitors see the bundled fallback.

## Main building blocks in `src/main.jsx`

| Area | Pieces |
| --- | --- |
| Shell | `PageShell` (title, meta description, scroll to top), `Header`, `Footer`, `ShareDialog` |
| Header behaviour | `useMobileHeader`, `HeaderSearch`, `searchStore` / `useSearch` |
| Home | `Home`, plus `HUB_TABS`, `sections` config, `sortItems`, `tabFromPath`, `divisionFromPath` |
| Controls | `FilterTabs`, `ControlSelect`, `StoreHero` |
| Cards | `StoreCard` (resource), `CourseCard`, `ApplicationCard`, `ServiceCard`, `CardFoot` |
| Actions | `ProductAction` (Download / Buy now / Register interest), `AppAction`, `ShareButton`, `WhatsAppButton` |
| Detail pages | `ProductDetail`, `CourseDetail`, `AppDetail`, `ServiceDetailPage` |
| Route guards | `ResourceRoute`, `CourseRoute`, `AppRoute`, `ServicesRoute`, `ServiceRoute` |
| Search | `searchAll`, `SearchPage` |

### The `sections` config (Home)

Each section is described once, and the bar, menus, counts and grid all read from it:

```js
resources: {
  items,                      // the list from the catalog
  catOf,                      // which field filters it (category / level / division)
  match,                      // the search matcher
  filterLabel,                // 'Category' or 'Level'
  noun: [singular, plural],
  cats,                       // the filter options
  labelOf,                    // display name for a filter value
  defaultSort,
  sortOptions,                // price sorts are added only when something is paid
  hasPaid,
}
```

Adding a fifth section means adding a tab id to `HUB_TABS` and `HUB_LABEL`, an entry in `sections`, and a card renderer in `grid`.

## Pricing logic (`getPricing`)

- `price > 0` → **paid** ("RM 29"); the CTA is Buy now, using `buyUrl` or a WhatsApp link.
- Otherwise, when there is a `fileUrl` → **free**; the CTA is Download.
- Otherwise → **soon**; the CTA is Register interest, which goes to `/contact`.
- **Download box**: clicking a free Download opens `ResourceDownloadModal` (`src/main.jsx`). It offers the newsletter ("Subscribe & download") with "No thanks, just download" underneath, so the email is optional. A sign-up posts to the portfolio's `/api/newsletter` (`VITE_PORTFOLIO_URL`, default `https://www.yusufaiman.me`; source `hub:<path>`), then the file downloads and a `newsletter_signup` event is recorded. After a sign-up, `ya-newsletter` in localStorage skips the box on later downloads. Ctrl/⌘-click still downloads directly.

Paid files are never stored in `public/` or in Supabase Storage. They live on the checkout platform.

## Deploy

- **How it deploys**: Vercel builds from the GitHub `main` branch.
- **Required env vars in Vercel**: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Without them the live site shows only the bundled fallback.
- **Content changes**: changes made in the admin appear without a deploy (data is fetched at runtime).
- **Rebuilds for SEO happen by themselves**: the page itself works at once, but its prerendered HTML and sitemap entry are written at build time. When the admin saves, publishes, unpublishes or deletes a live item, it calls the Edge Function `site-deploy`, which starts a build through a Vercel Deploy Hook (secret `HUB_DEPLOY_HOOK` in Supabase), at most once a minute. Without the secret nothing happens and you redeploy by hand.
- **Schema changes**: made in the admin repo (`ADMIN-YUSUF-AIMAN/supabase/migrations/`), then `npx supabase db push --remote --yes` from that folder.

## SEO

The hub is a client-rendered SPA, so `scripts/prerender.mjs` runs after `vite build` (`npm run build` does both):

- **Per-route HTML**: for every public route it writes `dist/<route>.html` with its own title, description, canonical URL, Open Graph/Twitter tags and JSON-LD.
- **Page text for crawlers**: the same file has the page's text inside `#root`, between `<!--page:start-->` and `<!--page:end-->`: heading, description, price, the About section, the FAQ and links to related pages. Search engines, AI crawlers and link previews read it without running JavaScript. The app replaces it as soon as it starts, with the same text.
- **Item SEO from the admin** (migration `20261210000000_item_seo.sql`): each resource, course, app and service has `seo_title`, `seo_description`, `focus_keyword`, `content` (the About section, Markdown), `faqs` (`[{q, a}]`) and `noindex`. Empty SEO fields fall back to the item's own title and description (`src/data/seo.js`). `noindex` items get `noindex, follow` and stay out of the sitemap.
- **About section**: `src/lib/content.js` turns the Markdown into HTML for both the app and the prerender. It knows the admin editor's blocks: `:::product` (a card for another hub item), `:::callout` and `:::embed` (YouTube and social posts, `src/lib/embeds.js`, a copy of the admin's rules). Raw HTML is shown as text.
- **IndexNow**: on production builds the script sends pages changed in the last two days to IndexNow (Bing, Yandex and others). The key is in the script and served at `/fdbdca60d85c3bdcd0da2fe6ed0e2973.txt`. Google reads the sitemap instead. `vercel.json` has `cleanUrls`, so `/courses` serves `courses.html`; unknown paths still fall back to `index.html`.
- **Routes covered**: `/`, `/courses`, `/apps`, `/services`, every service category, and every published resource, course, app and service, plus `/faq` and `/contact`.
- **Noindex routes**: `/search`, `/privacy-policy` and `/terms` get `noindex`.
- **Structured data**:
  - WebSite (with a search action), Person and ItemList on Home;
  - Book/CreativeWork, Course, SoftwareApplication and Service on detail pages, with the focus keyword as `keywords`;
  - FAQPage on detail pages that have FAQ entries;
  - FAQPage on `/faq`;
  - BreadcrumbList everywhere else.
- **Sitemap and robots**: `dist/sitemap.xml` (with `lastmod` from `updated_at`) and `dist/robots.txt`.
- **Data source**: published rows from Supabase, falling back to `src/data` when Supabase can't be reached, so the build never fails on it.
- **One source for titles**: titles and descriptions live in `src/data/seo.js` (`PAGE_SEO`, the `*Title` and `*Description` helpers). Row mapping lives in `src/lib/mappers.js`. Both the app (`setHead` in `main.jsx`) and the prerender script use them, so what Google renders matches the HTML.
- **Template markers**: the SEO block in `index.html` sits between `<!--seo:start-->` and `<!--seo:end-->`. Keep those markers. The script can safely run again on an already prerendered `dist/`.
- **Icons and share image**:
  - `public/favicon.ico`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` and `site.webmanifest` (the face logo);
  - `public/og-image.png`, the default 1200×630 share image.

## Analytics

`src/lib/track.js` records events in Supabase `site_events` (site `hub`). These feed the admin dashboard.
- **Page views:** `setHead` calls `trackPageView()` whenever the page changes.
- **Actions:** downloads, buy clicks, app opens and WhatsApp enquiries are recorded from their buttons.
- **What is sent:**
  - a random per-tab session id;
  - the referring domain (on the first page of a visit only);
  - the campaign the visit arrived by, as `<utm_medium>:<utm_campaign>`. It is read when the script loads (before any route tidies the address) and kept for the tab's visit. Links from a portfolio blog article arrive as `blog:<slug>`, so the admin credits the downloads, buy clicks and enquiries that follow to that article.
  - the device class.
- **What is skipped:** only hub.yusufaiman.me records; localhost, previews and bots do not.
- **Excluding your own visits:** `?notrack=1` turns tracking off in that browser.

## Known limits

- **Single bundle**: one `main.jsx` file of about 840 lines. If it keeps growing, split pages into `src/pages/` and cards into `src/components/`.
