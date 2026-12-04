# Admin dashboard

The admin moved out of this repo on 2026-12-04. It is now its own app:

- **Folder**: `C:\YUSUF AIMAN SITES\ADMIN-YUSUF-AIMAN` (Vite + React)
- **Domain**: `admin.yusufaiman.me`
- **Manages**: Hub content (resources, courses, apps, services, service categories) and Portfolio content (projects, skills, updates)
- **Full docs**: `ADMIN-YUSUF-AIMAN/README.md`

## What stayed in the hub

- **Redirects**: `vercel.json` sends `/admin` and `/admin/*` to `https://admin.yusufaiman.me` (with the rest of the path kept). `src/main.jsx` does the same in the browser, in case the SPA is served without the Vercel rules (for example `npm run dev`).
- **Fallback data**: `src/data/**` remains the offline fallback. `scripts/generate-seed.mjs` now writes the insert-only seed to `../ADMIN-YUSUF-AIMAN/supabase/seed.sql`.

## What moved

| Was in the hub | Now in the admin |
| --- | --- |
| `src/admin/*` | `src/admin/*`, with routes at `/` instead of `/admin` |
| row mappers in `src/lib/catalog.js` | copied to `src/lib/mappers.js` (the hub keeps its own) |
| `src/ui/shared.jsx`, `src/lib/supabase.js` | copied |
| `src/styles.css` | copied as `src/styles/site.css`, for previews |
| `supabase/` (migrations, seed, CLI link) | `supabase/`, which is now the only place schema changes are made |

The copies of `shared.jsx` and `styles.css` are not kept in sync automatically. If card styles or `getPricing` change in the hub, copy them to the admin as well, so the admin previews still match the site.

## How it was split (record)

1. Created the admin app and moved the code. The router base changed from `/admin` to `/`.
2. Added the `20261204000000_portfolio.sql` migration (`projects`, `skills`, `updates`) and pushed it.
3. Added portfolio entities. The admin tabs are grouped as **Hub** and **Portfolio**.
4. Removed the admin, `supabase/` and the `supabase` CLI dependency from the hub, and added the redirects.

Still to do: deploy the admin, and make the portfolio read projects and skills from Supabase, keeping its in-code content as the fallback.
