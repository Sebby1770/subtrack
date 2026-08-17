# SubTrack

A SaaS for tracking and managing subscriptions. Built with Next.js 14 (App Router), Supabase (auth + DB), Stripe (payments), Tailwind CSS, and Recharts.

**v2.1** adds a cashflow engine (rolled upcoming charges, 30-day cash out), alert actions, a what-if cancel planner, `.ics` export, and command-palette search for subscriptions.

**v2.0** adds a full demo mode (no backend required), calendar, settings, CSV, dark mode, and a command palette.

**Live features:**
- **Try the live demo** — no Supabase or Stripe needed. Seed data lives in `localStorage` behind a `subtrack_demo=1` cookie
- Email/password auth via Supabase, plus a Google OAuth button
- Per-user subscription tracking with row-level security
- Status (`active` / `paused` / `cancelled`), notes, manage URL, and currency
- Dashboard with monthly/annual toggle, budget progress, next-7 and next-30-day cash out
- Calendar of upcoming charges using rolled `next_charge_date`, plus `.ics` export
- Spending analytics plus a deterministic 12-month projection
- Structured alerts: unused (>30d), renewing soon (≤7d), duplicate categories, same-service, annualize heuristic, over-budget
- Alert actions (mark used, pause, open manage page) and an **If I cancel…** what-if planner
- CSV import/export, search, filters, and sort
- Command palette (⌘K / Ctrl+K) with subscription jump and ICS export
- Light / dark / system theme
- $5/mo Pro tier via Stripe Checkout and customer portal
- Mobile responsive

---

## Setup

You'll need accounts on **Supabase**, **Stripe**, and **Vercel** (all free to start) for a full production deploy. The **live demo works with zero env vars**.

### 1. Install

```bash
npm install
cp .env.local.example .env.local   # optional if you only want the demo
```

```bash
npm run dev
```

Open http://localhost:3000 and click **Try the live demo**.

```bash
npm test
npm run lint
```

### 2. Supabase (real accounts)

1. Create a project at https://supabase.com/dashboard
2. Once it's ready, go to **Settings → API** and copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (keep this secret — server-only)
3. Open the **SQL Editor**, paste the contents of `supabase/schema.sql`, and run it. This creates the `profiles` and `subscriptions` tables, RLS policies, and an auto-profile-on-signup trigger.
4. **Upgrading from 1.x:** re-run `supabase/schema.sql`. It is idempotent and adds v2 columns (`status`, `notes`, `url`, `currency` on subscriptions; `display_name`, `monthly_budget`, `currency` on profiles).
5. Go to **Authentication → Providers** and enable Email. Optionally enable **Google** for the landing-page OAuth button. For local dev you can disable "Confirm email" so signups work without inbox round-trips.

### 3. Stripe

1. Create an account at https://stripe.com (use **Test mode** during development — toggle in the top-right of the dashboard).
2. Go to **Developers → API keys** and copy:
   - Publishable key → `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
   - Secret key → `STRIPE_SECRET_KEY`
3. Go to **Product catalog → Add product**:
   - Name: `SubTrack Pro`
   - Price: `$5.00 USD` recurring monthly
   - Save, then click into the price and copy the **Price ID** (`price_1...`) → `STRIPE_PRO_PRICE_ID`
4. Set up the webhook (this is how Stripe tells your app a payment succeeded):

   **For local dev:**
   ```bash
   # Install Stripe CLI: https://stripe.com/docs/stripe-cli
   stripe login
   stripe listen --forward-to localhost:3000/api/stripe/webhook
   ```
   The CLI will print a `whsec_...` secret — paste it as `STRIPE_WEBHOOK_SECRET` in `.env.local`.

   **For production (after you deploy):**
   - Go to **Developers → Webhooks → Add endpoint**
   - URL: `https://yourdomain.com/api/stripe/webhook`
   - Events to listen for:
     - `checkout.session.completed`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
   - Copy the signing secret → set `STRIPE_WEBHOOK_SECRET` in Vercel env vars

5. Connect your bank account in **Settings → Payouts** so Stripe can pay you out. Stripe deposits funds 2–7 days after each charge.

### 4. Deploy to Vercel

```bash
git init && git add . && git commit -m "initial"
# Push to a new GitHub repo, then:
```

1. Import the repo at https://vercel.com/new
2. Add **all** environment variables from `.env.local` to the Vercel project settings (Settings → Environment Variables)
3. Update `NEXT_PUBLIC_SITE_URL` to your production URL (e.g. `https://subtrack.vercel.app`)
4. Update the Stripe webhook endpoint URL to point at your production domain (step 4 above)
5. Add the production URL to **Supabase → Authentication → URL Configuration → Site URL** so email confirmation links work

Deploy. You're live. Without env vars the marketing site and **Try the live demo** still work.

---

## Demo mode

- Landing **Try the live demo** hits `/demo`, sets cookie `subtrack_demo=1`, and redirects to `/dashboard`.
- Middleware allows `/dashboard`, `/subscriptions`, `/calendar`, `/analytics`, `/alerts`, and `/settings` when that cookie is present.
- Subscriptions and profile are stored in `localStorage` (`subtrack_demo_subs`, `subtrack_demo_profile`) with a seed set (Netflix, Hulu, YouTube Premium, Spotify, ChatGPT, iCloud, unused gym, paused Adobe).
- Demo users are treated as **Pro** so analytics and alerts are unlocked.
- **Exit demo** / **Sign out** clears the cookie and both localStorage keys.

---

## Project structure

```
app/
  (app)/                  ← protected route group (auth or demo cookie)
    layout.tsx            ← sidebar shell, fetches user + profile
    dashboard/page.tsx
    subscriptions/page.tsx
    calendar/page.tsx
    analytics/page.tsx
    alerts/page.tsx
    settings/page.tsx
  api/
    stripe/
      checkout/route.ts   ← creates Stripe Checkout session
      portal/route.ts     ← Stripe customer portal
      webhook/route.ts    ← updates is_pro on payment events
    subscriptions/
      route.ts            ← GET (list) + POST (create)
      [id]/route.ts       ← PATCH + DELETE
    profile/route.ts      ← GET + PATCH display name / budget / currency
  demo/route.ts           ← sets demo cookie, redirects to /dashboard
  auth/callback/route.ts  ← Supabase email / OAuth handler
  page.tsx                ← landing + login
  layout.tsx
  globals.css

components/
  AppShell.tsx            ← sidebar + header + command palette
  LandingClient.tsx       ← marketing + auth form + demo CTA
  DashboardClient.tsx
  SubsClient.tsx
  CalendarClient.tsx
  AnalyticsClient.tsx
  AlertsClient.tsx
  SettingsClient.tsx
  AddModal.tsx            ← add + edit
  Paywall.tsx             ← Stripe Checkout trigger
  CommandPalette.tsx
  ThemeProvider.tsx

lib/
  supabase/client.ts      ← browser client (safe when env is missing)
  supabase/server.ts      ← server + service-role clients
  supabase/env.ts
  stripe.ts
  utils.ts                ← types, formatters, auto-categorization, dates
  cashflow.ts             ← roll-forward, windows, annualize
  ics.ts                  ← VCALENDAR export
  alerts.ts               ← buildAlerts()
  csv.ts                  ← parse / serialize
  demo.ts                 ← cookie + seed data
  store.ts                ← demo localStorage vs authenticated API
  session.ts              ← server session (demo or Supabase)

tests/                    ← vitest, no backend required
middleware.ts             ← refreshes auth + protects routes + demo cookie
supabase/schema.sql       ← run this in Supabase SQL editor
.github/workflows/ci.yml  ← Node 20, npm ci, test, lint
```

---

## How payments flow

1. User clicks **Subscribe** in `Paywall.tsx`
2. Frontend POSTs to `/api/stripe/checkout`
3. Server creates (or reuses) a Stripe Customer linked to the Supabase user, creates a Checkout Session for the Pro price, returns the URL
4. Browser redirects to Stripe-hosted checkout page (PCI-compliant — your code never touches the card number)
5. After payment, Stripe redirects back to `/dashboard?upgraded=true`
6. **Independently**, Stripe sends a webhook to `/api/stripe/webhook` with `checkout.session.completed`. Your handler verifies the signature, then sets `is_pro = true` on the user's profile row using the service-role Supabase client
7. Money lands in your Stripe balance, which auto-pays out to your bank

When a user cancels via **Settings → Stripe customer portal**, Stripe sends `customer.subscription.deleted`, and the webhook flips `is_pro` back to `false`. Demo mode never calls Stripe.

---

## Tests and CI

```bash
npm test          # vitest run
npm run test:watch
npm run lint
```

Coverage includes `toMonthly`, `autoCategorize`, date helpers, `advanceChargeDate`, `fmt`, `buildAlerts` (including same-service and annualize), cashflow roll-forward, ICS export, CSV parse/serialize, and demo seed integrity (unused + upcoming + duplicate categories).

GitHub Actions (`.github/workflows/ci.yml`) runs on Node 20: `npm ci`, `npm test`, `npm run lint`.

---

## Notes

- **Demo vs production:** `createClient` and middleware no longer crash when `NEXT_PUBLIC_SUPABASE_*` are unset. Auth and Stripe routes return errors instead of taking down the demo.
- **Heuristics:** category detection, unused-sub suggestions, and forecasts are labeled as heuristics. There are no fake AI API calls.
- **Test mode vs live mode:** keep Stripe in test mode until you're ready to take real payments. To go live, swap your Stripe keys for live ones (`sk_live_...`) and re-create the Pro product in live mode (test products don't transfer).
- **Security:** the service-role Supabase key bypasses RLS. It's only used in `/api/stripe/webhook` and never exposed to the client. Don't import `createServiceClient` from any client component.
