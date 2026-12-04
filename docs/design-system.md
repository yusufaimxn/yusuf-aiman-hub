# Design system

The hub is **monochrome**: black, white and greys only. Colour comes from the content itself (cover images, app logos), never from the interface. Every colour, radius and timing comes from tokens in `src/styles.css`. Dark mode swaps the token values and nothing else.

## Tokens

### Colour

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--bg` | `#ffffff` | `#0a0a0a` | Page background |
| `--bg-subtle` | `#fafafa` | `#0e0e0e` | Quiet panels (app logo area, detail visuals) |
| `--surface` | `#ffffff` | `#111111` | Cards, menus, dialogs, buttons |
| `--muted-bg` | `#f4f4f4` | `#1a1a1a` | Search field, hover fills, disabled buttons |
| `--line` | `#e8e8e8` | `#242424` | Default borders and dividers |
| `--line-strong` | `#cfcfcf` | `#3a3a3a` | Input borders, share button border |
| `--fg` | `#0a0a0a` | `#fafafa` | Headings, primary text, focus rings |
| `--fg-2` | `#4a4a4a` | `#c4c4c4` | Body text |
| `--fg-3` | `#6e6e6e` | `#959595` | Secondary text, labels, placeholders |
| `--inv-bg` / `--inv-fg` | `#0a0a0a` / `#ffffff` | `#fafafa` / `#0a0a0a` | Active tab, primary button, selected stat |
| `--overlay` | 55% black | 70% black | Modal backdrop (with 6px blur) |
| `--shadow-pop` | soft 2-layer | deeper 2-layer | Popovers, menus and dialogs only |

Card covers without an image are always `#0a0a0a` (dark mode `#161616`), so a black "poster" reads the same in both themes.

Rules:

- Never use a raw hex in a component; add or reuse a token.
- Status is shown with text, not colour ("Coming soon", "Free", "By quote").

### Type

| Role | Font | Notes |
| --- | --- | --- |
| UI and body | **Inter** 400–800 (`--font-sans`) | Base 16px, line-height 1.55 |
| Display accent | **Playfair Display** italic (`--font-serif`) | Only the second half of hero titles: "Technology, *made simple.*" |
| Labels and data | **JetBrains Mono** (`--font-mono`) | Eyebrows, counts, prices, badges, codes (WEB-01); uppercase with letter-spacing |

- Hero H1: `clamp(44px, 5.6vw, 68px)`, weight 700, letter-spacing −0.055em, line-height 1.
- Card title: 15px/600 (13px on phones).
- Card text: 13px, `--fg-3`.
- Mono labels: 10–11px, letter-spacing 0.03–0.08em.

### Shape, spacing and motion

- **Radii**: `--r-sm` 8, `--r-md` 12, `--r-lg` 16 (cards), `--r-pill` 999 (buttons, tabs, badges, search).
- **Layout**: `--max` 1200px container; 18px side gutter at ≤900px, 16px at ≤560px.
- **Motion**:
  - Easing `--ease` `cubic-bezier(.2,.7,.2,1)`, with `--t-fast` .15s and `--t-med` .25s.
  - Cards fade up 14px over .35s, staggered 30ms (capped at 8).
  - Hover lifts cards by 3px and switches the border to `--fg`.
  - `MotionConfig reducedMotion="user"`, together with a `prefers-reduced-motion` block, turns motion off for those who ask.

### Breakpoints

| Width | What changes |
| --- | --- |
| ≤1100px | Grids go to 3 columns |
| ≤900px | Grids go to 2 columns. The header becomes `position:fixed`, with search on its own row (page gets `padding-top:117px`). Detail pages stack. |
| ≤640px | Share dialog and detail-page logo sizing |
| ≤560px | Section tabs become a 4-column segmented control. Filters move next to the result count. Card text and tags are hidden; the title and action stay. |
| ≥901px | The header is a 3-column grid, so the search sits in the true centre |

## Theme

- `data-theme="light|dark"` sits on `<html>`. It is saved in `localStorage` under `yusuf-theme`.
- An inline script in `index.html` applies the saved theme before paint, so there is no flash.
- The toggle shows a sun in light mode and a crescent moon in dark mode (`src/ui/shared.jsx`).

## Components

### Header (`Header`)

- **Desktop**: three columns. Logo on the left, search in the centre, then Portfolio ↗ and the theme switch on the right.
- **No section links**: everything lives on the home page, so the header has no nav and no hamburger menu.
- **Mobile, at the top of the page**: logo and buttons on row 1, full-width search on row 2.
- **Mobile, after 60px of scroll**: the header drops to one row, and search becomes an icon that opens the field.
- **Mobile, scrolling down past 140px**: the header slides away, leaving only the sticky section bar. Scrolling up brings the one-row header back.
- **Mobile, never hides while**: search is open or something in the header has focus.
- **How it works**: the state is set on `<html data-header="compact|hidden">` by `useMobileHeader()`.

### Search (`HeaderSearch`)

- One query is shared across the site (`searchStore`). The `/` key focuses it.
- While typing, a dropdown shows matches grouped as Resources, Apps, Courses and Services.
- Enter opens `/search?q=`.
- On the home page the query also filters the active section, and each section tab shows how many items match.

### Home hub (`Home`)

1. **Hero**: eyebrow "Yusuf Aiman Hub", the title, and a line of copy. A stats strip (40 Resources, 3 Courses, 28 Apps, 48 Services) works as a second set of section switches; the active section is inverted.
2. **Sticky bar**: section tabs (Resources, Courses, Apps, Services) on the left. On the right, the section's own filter and Sort:
   - Category for resources, apps and services; Level for courses.
   - Resources also get a Price filter when any item is paid.
3. **Results line**: "Showing 40 resources in Cheat Sheets for "wifi"", plus Clear.
4. **Grid of cards**, then a WhatsApp call-to-action on the Services section.

### Filter and sort menus (`ControlSelect`)

- **Desktop**: a pill showing the label and the current value ("CATEGORY  All resources ⌄").
- **Mobile**: a round icon button that turns inverted when a non-default value is set.
- **Menu**: a mono header, then options with counts and a check mark on the current one. Arrow keys move through the list; Escape closes it.

### Cards (one shape for everything)

Resources, courses, apps and services all render the same card (`sf-card`), so the grid never has odd sizes.

1. **Media** at 4:3. One of:
   - the cover image;
   - a black poster with the item's initials or code;
   - for apps, the logo in a rounded frame on `--bg-subtle`.
2. **Badges on the media**: category or level (white pill, top-left) and Featured (black pill, top-right).
3. **Title**: always takes 2 lines of height.
4. **Description**: 2 lines, clamped.
5. **Tag row**: always reserved, even when empty. Contents:
   - resources: their tags;
   - courses: topics;
   - services: the code;
   - apps: "Omni".
6. **Status line**: FREE, COMING SOON, BY QUOTE, AVAILABLE, "From RM X" or a price.
7. **Action row**: a full-width CTA, then a round share button.

| Item | CTA |
| --- | --- |
| Free resource | Download |
| Paid resource or course | Buy now |
| Coming-soon resource or course | Register interest (shows "Notify me" on phones) |
| Service | Details |
| Available app | Open app (new tab), or Download for .apk, .exe, .zip and similar |
| Unavailable app | Coming Soon, greyed and disabled |

The whole card is clickable through the title link's `::after` overlay. The CTA and share buttons sit above it.

Every card measures exactly the same in every section: 448px tall on desktop and 261px on a 390px-wide phone. Keep it that way: any new card content must fit the reserved rows.

### Share (`ShareButton` and `ShareDialog`)

- **On touch devices with `navigator.share`**: opens the phone's own share sheet.
- **Elsewhere**: opens a dialog with the link, a Copy link button ("Copied ✓" on success), and WhatsApp, Telegram, Facebook, X, LinkedIn and Email.
- **Where it appears**: on every card, and as a labelled "Share" button on every detail page.

### Detail pages

- **Shared layout**: breadcrumbs, then a two-column hero (text on the left, visual on the right): eyebrow, H1, lede, tags, then a buy row with status, CTA and Share.
- **Resource** (`/resources/:slug`): the cover as a 4:5 poster.
- **Course** (`/courses/:slug`): cover or initials poster, "What you will learn", then more courses.
- **App** (`/apps/:slug`): a large logo panel, then similar apps in the same category.
- **Service** (`/services/:division/:slug`): overview, capabilities, deliverables, fit and scope lists, related services, and a WhatsApp CTA.

### Buttons

| Variant | Look |
| --- | --- |
| `.button-primary` | Inverted pill |
| `.button-secondary` | Surface pill with a strong border |
| `.button-app-disabled` / `:disabled` | Muted fill, `--fg-3` text, not-allowed cursor |

- **Height**: 42px by default, 38px in cards and 34px on phones.
- **Arrow icon**: buttons that navigate end in an arrow icon.

### Icons

- **Style**: inline SVG line icons on a 24px grid, 1.8 stroke, round caps, in `src/ui/shared.jsx` (`<Icon name="…" />`).
- **Rule**: no emoji and no icon fonts. When adding an icon, add its path to the same map.

### Accessibility rules in use

- **Focus**: visible on every control (2px `--fg` outline or 3px soft ring).
- **Labels**: icon-only buttons carry `aria-label`; the live "Link copied" message uses `aria-live`.
- **Dialogs**: focus moves into the dialog on open and returns to the button that opened it on close. Escape or a backdrop click closes them.
- **Tabs**: they use `role="tablist"` and `aria-selected`; the stats buttons use `aria-pressed`.
- **Touch targets**: at least 34px on phones and 38–42px on desktop.

## Admin look

The admin app (`ADMIN-YUSUF-AIMAN/src/admin/admin.css`) uses the same tokens and fonts with denser forms:

- cards titled in mono caps;
- 42px inputs;
- a segmented control for status;
- creatable dropdowns for categories;
- a live preview card;
- a Hub / Portfolio switch in the top bar, with that group's sections in a second row.

See [admin.md](admin.md).
