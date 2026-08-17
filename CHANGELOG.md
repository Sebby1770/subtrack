# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.1.0] - 2026-08-17

### Added
- Cashflow engine (`rollForward`, `chargesInWindow`, `sumWindow`, `annualize`) so past `next_charge_date` values roll to the next future charge
- Dashboard **Next 30 days cash out** card with the next six actual charge events
- Alert actions: mark unused as used / pause, and open the manage URL (or edit) for renewals
- `same-service` alerts (two Netflix accounts) and heuristic `annualize` alerts for expensive weekly/monthly plans
- **If I cancel…** what-if planner on Alerts with live yearly savings and **Pause selected**
- `.ics` export of upcoming charges from Calendar and the command palette
- Command palette subscription search, arrow-key navigation, and ICS export command

### Changed
- Demo and live subscription lists apply roll-forward before display; demo persists rolled dates to localStorage once

## [2.0.0] - 2026-08-17

### Added
- Demo mode with `subtrack_demo=1` cookie, localStorage store, and **Try the live demo** on the landing page
- Seed subscriptions that exercise unused, upcoming-charge, and duplicate-category alerts
- Calendar page with a month grid of rolled upcoming charges
- Settings page: display name, monthly budget, currency, theme, exit demo / sign out, Stripe portal
- Edit subscription modal (name, price, cycle, category, dates, status, notes, URL, mark as used)
- Subscriptions search, category/status filters, sort, status badges, CSV import and export
- Command palette (⌘K / Ctrl+K)
- Dark mode via `class` on `<html>`, persisted theme, system preference default
- Google OAuth button on the landing page
- Landing marketing: features, Free vs Pro $5 pricing, demo CTAs
- Dashboard monthly budget bar, annual vs monthly toggle, next-7-days cash out
- `buildAlerts()` for unused, renewing-soon, duplicates, and over-budget
- Deterministic 12-month spend projection on Analytics
- `PATCH /api/subscriptions/[id]` and richer `POST /api/subscriptions`
- `GET`/`PATCH /api/profile`
- Additive schema columns on `subscriptions` and `profiles`
- Vitest suite and GitHub Actions CI (Node 20)

### Changed
- Subscription model now includes `status`, `notes`, `url`, and `currency`
- `fmt` uses `Intl.NumberFormat` and an optional currency code
- Broader `autoCategorize` keyword list
- Supabase and Stripe clients no longer crash when env vars are missing (demo-safe)
- Alerts UI consumes structured `buildAlerts` output
- README rewritten for v2

### Fixed
- App is usable without Supabase or Stripe via demo mode
