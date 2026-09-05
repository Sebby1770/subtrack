# Changelog

## Unreleased

### Added
- Full subscription management with edit, pause/resume, mark-used, delete, status filters, renewal sorting, import limits, and accessible feedback states.
- Strict shared validation for subscription create/patch payloads, plus forward 12-month renewal cashflow calculations and regression tests.
- Subscription API authorization/error regression tests and a GitHub Actions quality pipeline that runs without production credentials.

### Changed
- Replaced illustrative “AI” claims and arbitrary growth factors with deterministic renewal-date forecasts, true duplicate-name detection, and usage-based savings reviews.
- Hardened Supabase with explicit Data API grants, owner-scoped RLS policies, protected entitlement writes, validation constraints, and an active-renewal index.
- Raised the supported runtime to Node.js 22+ and enabled strict TypeScript checking.

## [3.0.0] — 2026-08-22

### Changed
- Renamed the product and repository from **SubTrack** to **RecurCue**: “Every renewal, right on cue.”
- Added a purpose-built renewal-loop brand mark, application icon, PWA manifest, and matching GitHub Pages favicon.
- Updated app metadata, package identity, UI copy, CSV filenames, documentation, demo URLs, and the Pro product name.
- Moved the static demo to `recurcue-demo-v30`; existing `subtrack-demo-v22` and `subtrack-demo-v21` browser data migrates automatically.
- Upgraded Next.js 14 / React 18 to Next.js 16 / React 19, migrated middleware to `proxy.ts`, adopted async request APIs, and moved linting to ESLint's flat config.

### Compatibility
- Supabase tables, Stripe IDs, and stored subscription data are unchanged. Only public branding and client-side demo identifiers changed.

## [2.5.0] — 2026-08-21

### Added
- Forecast engines in `lib/forecast.ts`: `quietestMonth` (min `cashflowByMonth`; ties pick the smallest month), `pausedMrr` (paused rows priced as if active; canceled is 0), `categoryRank` (`{name, mrr, share, count}[]` of active categories, MRR desc then name), `upcomingTotal` (sum of `upcomingCharges`).
- What-if page: quietest month, resume-paused lift, 30-day total, category-rank table.
- Dashboard: 30-day total, quietest month, resume-paused lift.
- GitHub Pages demo (`docs/`): category rank, quietest month, paused MRR, 30-day total, and a **Resume paused** button. Storage key remains `subtrack-demo-v22`. Live: https://sebby1770.github.io/subtrack/

## [2.4.0] — 2026-08-21

### Added
- Forecast engines in `lib/forecast.ts`: `weeklyBurn` (MRR × 12 / 52), `cycleMix` (active count and MRR by weekly/monthly/yearly), `collisionDays` (upcoming dates with 2+ charges: `{date, count, amount, names}`), `pauseTopSavings` (top N stack-rank names and MRR; `n` is floored, below 1 yields empty).
- What-if page: weekly burn, pause-top-3 savings, cycle-mix table, 30-day collision list.
- Dashboard: weekly burn and collision-day count.
- GitHub Pages demo (`docs/`): cycle mix, collision line, weekly burn, pause-top-3 savings, and a **Pause top 3** button. Storage key remains `subtrack-demo-v22`. Live: https://sebby1770.github.io/subtrack/

## [2.3.0] — 2026-08-21

### Added
- Forecast engines in `lib/forecast.ts`: `stackRank` (active subs by monthly MRR desc then name; `{name, mrr, share}[]` with share of total MRR, 0 if MRR is 0), `peakMonth` (`{month: 1–12, amount}` of max `cashflowByMonth`; ties pick the smallest month number), `nextBigCharge` (largest `upcomingCharges` amount within N days, default 30; ties: earlier date then name; null if none).
- What-if page: stack-rank table (top 5), peak month line, next big charge line.
- Dashboard: next big charge line when a charge is present.
- GitHub Pages demo (`docs/`): stack rank (top 5), peak month, next big charge, and a **Pause unused** button that sets `status` to `paused` on active subs idle 30+ days. Storage key remains `subtrack-demo-v22` (migrated from v21). Live: https://sebby1770.github.io/subtrack/

## [2.2.0] — 2026-08-21

### Added
- Forecast engines in `lib/forecast.ts`: `herfindahl` (HHI of active MRR category shares, 0 if MRR is 0, range ~0–1), `largestCategory` (`{name, mrr, share}` or null), `budgetGap` (`{budget, mrr, gap}` where gap = MRR − budget; positive means over budget).
- What-if page: monthly budget number input (local state, 0 = unset; over/under when set), plus HHI and largest-category cards.
- Dashboard line for HHI and largest category when subscriptions exist.
- GitHub Pages demo (`docs/`): monthly budget input, HHI / largest-category readout, CSV import (`name,price,cycle`). `localStorage` key `subtrack-demo-v22` with migration from `subtrack-demo-v21`. Live: https://sebby1770.github.io/subtrack/

## [2.1.0] — 2026-08-21

### Added
- Forecast engines in `lib/forecast.ts`: `cancelUnusedSavings` (MRR of active subs idle longer than N days, default 30), `duplicateNames` (case-insensitive name groups with length > 1), `cashflowByMonth` (12 UTC calendar-month totals via `chargesInRange`, active only).
- What-if page (`/what-if`) with cancel-unused savings, duplicate name count, and a 12-month cashflow table for the current UTC year. Linked from the app shell and dashboard.
- Dashboard cards for unused-cancel savings and duplicate name count.
- Static GitHub Pages demo in `docs/` (`index.html`, `styles.css`, `app.js`, `.nojekyll`): list, add/pause, month calendar, CSV export, unused savings, duplicate names. Sample data in `localStorage` key `subtrack-demo-v21`. Live: https://sebby1770.github.io/subtrack/

### Notes
- The SaaS app remains Next.js (not a static export). Pages hosts only the `docs/` demo from `main`.

## [2.0.0] — 2026-08-21

### Added
- Pure money and calendar engines in `lib/forecast.ts`: `toYearly`, `mrr` / `arr`, `upcomingCharges`, `nextOccurrence`, `chargesInRange`, `monthGrid` (Sunday-start). No Stripe or Supabase required.
- CSV import/export in `lib/csv.ts` (`csvEscape`, `subscriptionsToCsv`, `parseSubscriptionsCsv`). Columns: `name,price,cycle,category,next_charge_date,last_used_date,status,notes`. Bad rows are skipped and returned as `{ ok, errors }`.
- Calendar page (`/calendar`) with a month grid of charges, prev/next month navigation, and a link from the app shell.
- Optional subscription `status` (`active` | `paused` | `canceled`, default `active`) and `notes`.
- Vitest suite (`npm test`) covering forecast math, month-end clamping, and CSV round-trips (including names with commas).

### Changed
- `toMonthly` (and therefore MRR / ARR) treats paused and canceled subscriptions as $0.
- Dashboard shows ARR next to the yearly projection and a paused count when any subscriptions are paused.
- `POST /api/subscriptions` accepts `status` and `notes` (and optional category/dates). Existing clients that only send `name`, `price`, and `cycle` still work.

### Schema
- Idempotent additions on `public.subscriptions`:
  - `status text default 'active'`
  - `notes text`
- Existing rows are not dropped.

### Notes
- `nextOccurrence` uses UTC civil dates. Monthly and yearly charges clamp to the last valid day of the target month (e.g. `2026-01-31` monthly → `2026-02-28`). Walking from the clamped date does not restore the original day (`2026-02-28` → `2026-03-28`).
