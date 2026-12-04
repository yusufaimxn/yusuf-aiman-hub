# Yusuf Aiman Hub — documentation

Reference for the hub's design, code and data, written so the same decisions can be carried to the portfolio (`WEBSITE-YUSUF-AIMAN`) and to the admin app (`ADMIN-YUSUF-AIMAN`), which was split out of this repo.

| Document | What it covers |
| --- | --- |
| [design-system.md](design-system.md) | Tokens, type, layout, components and the rules behind them |
| [architecture.md](architecture.md) | Stack, routing, data flow, file map, deploy |
| [data-and-security.md](data-and-security.md) | Supabase tables, RLS, storage, env vars, admin access |
| [admin.md](admin.md) | Where the admin went (admin.yusufaiman.me) and what stayed here |
| [changelog.md](changelog.md) | What changed in the redesign, in order |

The owner's step-by-step guide to adding products (in Malay) is [../PRODUCT-MANAGEMENT-GUIDE.md](../PRODUCT-MANAGEMENT-GUIDE.md).

## At a glance

- **Product**: one page that gathers technology resources (ebooks, infographics, cheat sheets), courses, apps and services. Each item also has its own shareable page.
- **Stack**: React (single-page app) + Vite, plain CSS with design tokens, `motion` for card entrances, Supabase (Postgres, Auth, Storage), hosted on Vercel.
- **Repo**: `github.com/yusufaimxn/yusuf-aiman-hub`, local folder `C:\YUSUF AIMAN SITES\HUB-YUSUF-AIMAN`.
- **Supabase project**: ref `uyionvutboouumbliwdo` (Singapore, free plan).
- **Sibling project**: `C:\YUSUF AIMAN SITES\WEBSITE-YUSUF-AIMAN`, the portfolio at yusufaiman.me (Next.js 15 + Tailwind 4). It is a different stack, so carry the design decisions across, not the CSS files.

## Commands

```bash
npm run dev        # local dev server (Vite)
npm run build      # production build into dist/, then scripts/prerender.mjs (SEO pages, sitemap, robots)
node scripts/generate-seed.mjs          # rebuild the admin repo's supabase/seed.sql from src/data (insert-only)
```

On this machine Node is not on the default PATH for Git Bash. Run `export PATH="/c/ProgramData/nvm/v22.23.1:$PATH"` first.
