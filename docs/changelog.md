# Changelog — hub redesign

Changes made during the redesign, oldest first. Dates are when the work was done (2026-12-03 to 2026-12-04).

## Look and feel

1. **Services restyled to match Home and Apps**: storefront hero, filter tabs, sort menu and card grid.
2. **Native `<select>` replaced by a custom menu** (`ControlSelect`). It shows a labelled pill on desktop and an icon button on phones, has a check mark on the chosen option, and works with the keyboard.
3. **Portfolio link** to yusufaiman.me added to the header and the footer.
4. **Dark-mode icon** changed to a proper crescent moon.
5. **Mobile card fix**: "Register interest" became "Notify me" on phones so it fits.

## Content moves to Supabase, with an admin

6. **Supabase project linked** and four migrations pushed:
   - tables for products (resources), courses, apps, services and service categories;
   - RLS;
   - `covers` and `downloads` buckets.
7. **Catalog store** (`src/lib/catalog.js`): loads live data and caches it. The bundled `src/data` is the fallback when Supabase is down.
8. **`/admin` dashboard**: sign-in, list, create, edit, duplicate and delete for resources, courses, apps and services, with uploads, a live preview, Ctrl+S, an unsaved-changes guard and toasts.
9. **Security hardening**:
   - `is_admin()` moved to a private schema;
   - SVG removed from allowed uploads;
   - the seed made insert-only so it never overwrites admin edits;
   - the admin email and password are kept out of the repo.
10. **Creatable dropdowns** for Category and Type (resources), Level (courses), Category (apps) and service categories. A new service category is a database row and becomes a tab on the site.
11. **Cover image upload** for services (resources and courses already had it). Apps use a logo.
12. **Category and Type fields aligned** in the editor (`.adm-two { align-items:start }`).

## Pages and sharing

13. **Courses page** added at `/courses` (later folded into the home page; see 17).
14. **Detail pages for courses** (`/courses/:slug`) **and apps** (`/apps/:slug`), so every item has a shareable URL.
15. **Share button** on every card and every detail page. It uses the phone's own share sheet, or a dialog with Copy link, WhatsApp, Telegram, Facebook, X, LinkedIn and Email.
16. **Mobile header** made minimal on scroll:
    - full at the top;
    - one row once scrolled, with search behind an icon;
    - hidden while scrolling down, back when scrolling up.

## One-page hub

17. **Home becomes the whole hub**:
    - the sticky bar has section tabs (Resources · Courses · Apps · Services) on the left and that section's own filter and Sort on the right;
    - the hero stats double as section switches;
    - URLs follow the section (`/courses`, `/apps`, `/services/web-applications`), and Back and Forward work.
18. **Header nav removed**: Resources, Courses, Apps, Services and the hamburger menu are gone. The header keeps the logo, search, Portfolio and the theme switch.
19. **One card shape** for all four sections:
    - 4:3 media;
    - title with 2 lines reserved, description of 2 lines, and a tag row that is always there;
    - a status line, then a full-width CTA followed by the share button.

    Measured: every card is 448px tall on desktop and 261px on a 390px phone.
20. **Header search** sits in the true centre on desktop (three-column grid).

## Moved

21. **Project folder moved**: from `C:\HUB YUSUF AIMAN` to `C:\YUSUF AIMAN SITES\HUB-YUSUF-AIMAN`, next to the portfolio. The Git remote and Vercel are unchanged.

## Admin split

22. **Admin moved to its own app** (`ADMIN-YUSUF-AIMAN`, for admin.yusufaiman.me). It also manages the portfolio. See [admin.md](admin.md).
    - New Supabase tables `projects`, `skills` and `updates` (migration pushed; RLS checked).
    - The admin has a Hub / Portfolio switch.
    - The hub redirects `/admin` to the new domain. It no longer holds `supabase/` or the Supabase CLI.

## Still open

- **Vercel env vars**: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in Vercel.
- **Supabase sign-ups**: turn off public sign-ups.
- **Share previews**: per-item preview images for shared links need server-side meta tags.
- **Admin deploy**: new Vercel project, DNS for admin.yusufaiman.me, env vars, and the Supabase redirect URL (see the admin README).
- **Portfolio data**: import the 30 projects and 45 skills (`seed-portfolio.sql`), then make the portfolio read them from Supabase.

## SEO (2026-12-04)

- **Prerendered pages**: `scripts/prerender.mjs` gives every public route its own head and structured data, and writes `sitemap.xml` and `robots.txt`. See [architecture.md](architecture.md#seo).
- **Matching titles in the app**: `setHead` in the app now sets the same title, description, canonical and share tags when you navigate.
- **Face-logo icons**: favicon, app icons, a web manifest and a default share image, all using the face logo. `logo.png` was shrunk from 2000px to 256px.
