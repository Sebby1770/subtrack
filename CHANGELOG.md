# Changelog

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
