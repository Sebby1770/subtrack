# Changelog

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
