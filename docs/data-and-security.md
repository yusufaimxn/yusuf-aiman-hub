# Data and security

All content lives in one Supabase project (ref `uyionvutboouumbliwdo`). The schema is defined only by the migration files, which now live in the admin repo (`ADMIN-YUSUF-AIMAN/supabase/migrations/`). They are applied in order and all are already pushed to the live database. The same project also holds the portfolio tables (`projects`, `skills`, `updates`); see the admin README.

| Migration | What it does |
| --- | --- |
| `20261203000000_catalog.sql` | `admin_users`, `is_admin()`, `touch_updated_at()` trigger, `products`, `courses`, RLS, storage buckets and policies |
| `20261203000100_private_is_admin.sql` | Moves `is_admin()` into a `private` schema so it is not callable through the REST API; lets a signed-in user read their own `admin_users` row |
| `20261203000200_apps_services.sql` | `apps` and `services` tables with RLS |
| `20261203000300_service_divisions_and_covers.sql` | `service_divisions` table (service categories become data), foreign key from `services.division`, `services.cover_url` |
| `20261204000000_portfolio.sql` | Portfolio tables `projects`, `skills` and `updates`, with the same conventions and RLS. Checked with the publishable key: anonymous inserts are refused. |

## Tables

Every content table has:
- `id`, a uuid key (service categories use a text id instead);
- `slug`, unique, matching `^[a-z0-9]+(-[a-z0-9]+)*$`;
- `featured`;
- `status`, either `draft` or `published`;
- `sort_order`;
- `created_at` and `updated_at`, kept current by a trigger.

| Table | UI name | Key columns |
| --- | --- | --- |
| `products` | Resources | `title`, `type`, `category`, `description`, `tags[]`, `mark` (cover initials), `cover_url`, `file_url`, `file_type`, `download_name`, `pages`, `price`, `currency`, `buy_url` |
| `courses` | Courses | `title`, `level`, `description`, `topics[]`, `cover_url`, `price`, `currency`, `buy_url` |
| `apps` | Apps | `name`, `description`, `category`, `logo_url`, `availability` (`coming-soon` / `available`), `app_url` |
| `services` | Services | `code` (unique, `ABC-01`), `division` → `service_divisions.id`, `name`, `short_description`, `overview`, `capabilities[]`, `deliverables[]`, `suitable_for[]`, `scope_considerations[]`, `related_services[]` (codes), `price_from`, `currency`, `cover_url` |
| `service_divisions` | Service categories | `id`, `code` (2–5 capitals, prefix for service codes), `name`, `short_name` (tab label), `slug`, `description`, `sort_order` |
| `admin_users` | Who may edit | `user_id` → `auth.users.id` |

Notes:
- **Free-text categories**: resource `category` and `type`, course `level` and app `category` are free text. The admin offers existing values and lets you create new ones.
- **Service categories are rows**: `services.division` has a foreign key with `on update cascade` and `on delete restrict`, so a category that still has services cannot be deleted.
- **Price meaning**: `price > 0` makes an item paid. An empty price with a `file_url` makes it free. With neither, it shows as coming soon.

## Row Level Security

| Who | Can do |
| --- | --- |
| Anyone (publishable key) | `select` rows where `status = 'published'`, and all of `service_divisions` |
| Signed-in user | Read their own `admin_users` row (so the admin can tell whether they are an admin) |
| Admin (`private.is_admin()` is true) | Insert, update and delete in every content table and in `service_divisions`; upload, replace and delete in the `covers` and `downloads` buckets |

`private.is_admin()` is a `security definer` function. It returns true only when the caller's `auth.uid()` is in `admin_users` and their email is confirmed. It is not exposed through the REST API.

All of this was verified with the publishable key:
- anonymous insert, update, delete and upload are refused;
- `admin_users` is not readable.

## Storage

| Bucket | Public | Limit | Types | Used for |
| --- | --- | --- | --- | --- |
| `covers` | yes | 5 MB | PNG, JPEG, WebP, AVIF | Resource, course and service covers; app logos |
| `downloads` | yes | 50 MB | PDF, PNG, JPEG, WebP | Free resource files only |

- **Paths**: uploads go to `<folder>/<timestamp>.<ext>`, for example `services/<slug>/…` or `courses/<slug>/…`.
- **Caching**: files are cached for a year and never overwritten (`upsert: false`).
- **SVG is not allowed**: it can carry scripts.
- **Paid files never go in a public bucket**: they stay on the checkout platform (Payhip, Gumroad, ToyyibPay…), linked through `buy_url`.

## Environment variables

| Name | Where | Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | `.env` locally, and Vercel | `https://uyionvutboouumbliwdo.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `.env` locally, and Vercel | `sb_publishable_…`. Safe in the browser because RLS does the protecting |

- `.env` is gitignored; `.env.example` shows the shape.
- **Never** put the secret or `service_role` key in this repo, in Vercel env vars for the frontend, or in any client code.

## Admin accounts

1. Create the user in Supabase → Authentication → Users, with Auto Confirm ticked.
2. Grant access in the SQL editor:
   ```sql
   insert into public.admin_users (user_id) select id from auth.users where email = 'person@example.com';
   ```
3. Admin emails are kept out of migrations on purpose, because migrations are committed to GitHub.

## Open security tasks

- [ ] Turn off **Allow new users to sign up** (Supabase → Authentication → Sign In / Providers). Sign-ups cannot reach the data because of RLS, but there is no reason to allow them.
- [ ] Add the two env vars in Vercel → Settings → Environment Variables, then redeploy.
- [ ] Add `https://admin.yusufaiman.me` to Supabase → Authentication → URL Configuration (redirect URLs). See [admin.md](admin.md).

## Seed data

- **What the seed is**: `ADMIN-YUSUF-AIMAN/supabase/seed.sql`, generated by `node scripts/generate-seed.mjs` (in this repo) from `src/data/**`. Every statement is `on conflict do nothing`, so re-running it never overwrites edits made in the admin.
- **What `src/data/**` is**: the offline fallback only. The live source of truth is the database.
