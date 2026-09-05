# RecurCue

**Every renewal, right on cue.** RecurCue is a subscription intelligence dashboard for seeing recurring spend, planning upcoming charges, and finding what to cancel. Built with Next.js 16 (App Router), React 19, Supabase, Stripe, Tailwind CSS, and Recharts.

**Live demo (GitHub Pages, no login):** https://sebby1770.github.io/recurcue/

**Live features:**
- Email/password auth via Supabase
- Per-user subscription tracking with explicit Data API grants and row-level security
- Validated create/edit/pause/resume/mark-used/delete workflows with renewal, category, status, and notes
- Dashboard with MRR, yearly / ARR, weekly burn, upcoming charges, next big charge, 30-day total, collision-day count, quietest month, resume-paused lift, category breakdown, HHI, and largest category
- Cancel-unused savings (MRR of active subs idle 30+ days) and duplicate name count
- What-if page: stack rank (top 5), category rank, cycle mix, charge collisions, pause-top-3 savings, resume-paused lift, weekly burn, peak and quietest months, next big charge, 30-day total, monthly budget (over/under), HHI, largest category, unused savings, duplicate names, 12-month UTC cashflow table
- Calendar month view of charges (prev/next month)
- CSV import and export of subscriptions
- Spending analytics (trend chart, category bars)
- Smart alerts (duplicates, unused, upcoming renewals)
- Auto-categorization of new subscriptions
- Paused / canceled status — MRR treats paused and canceled as $0
- $5/mo Pro tier via Stripe Checkout for renewal planning and ranked savings scenarios
- Mobile responsive
- Pure money/calendar/CSV engines with Vitest (`npm test`) — no live Stripe or Supabase required
- Static GitHub Pages demo (`docs/`) — list, add/pause, pause unused, pause top 3, resume paused, calendar, CSV import/export, budget, HHI, stack rank, category rank, cycle mix, collisions, peak and quietest months, next big charge, unused savings, duplicate names

---

## Setup

You'll need **Node.js 22+** and accounts on **Supabase**, **Stripe**, and **Vercel** (all free to start). Total setup time: 30–60 minutes.

### 1. Install

```bash
npm install
cp .env.local.example .env.local
```

### 2. Supabase

1. Create a project at https://supabase.com/dashboard
2. Once it's ready, go to **Settings → API** and copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (keep this secret — server-only)
3. Open the **SQL Editor**, paste the contents of `supabase/schema.sql`, and run it. This creates the `profiles` and `subscriptions` tables, explicit authenticated-role grants, ownership-based RLS policies, validation constraints, indexes, and an auto-profile-on-signup trigger. Re-run the idempotent script after pulling schema changes; it does not drop subscription rows.
4. Go to **Authentication → Providers** and make sure Email is enabled. For local dev you can disable "Confirm email" so signups work without inbox round-trips.

### 3. Stripe

1. Create an account at https://stripe.com (use **Test mode** during development — toggle in the top-right of the dashboard).
2. Go to **Developers → API keys** and copy:
   - Publishable key → `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
   - Secret key → `STRIPE_SECRET_KEY`
3. Go to **Product catalog → Add product**:
   - Name: `RecurCue Pro`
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

### 4. Tests

Forecast, calendar, CSV, and subscription-input validation are pure TypeScript. Subscription route tests mock Supabase to verify authentication, owner filtering, input rejection, and safe error responses. Tests do not call live Stripe or Supabase services.

```bash
npm test
```

Run `npm run verify` for tests, lint, generated route types, strict TypeScript checking, and the production build. GitHub Actions runs the same checks on pull requests and `main`/`codex/**` pushes using build-only placeholder credentials; it does not exercise live authentication or billing.

Monthly `nextOccurrence` clamps to the last day of the target month (for example `2026-01-31` → `2026-02-28`) and then walks from that clamped date.

`cancelUnusedSavings` uses `daysSince(last_used_date)` and only counts active subscriptions. `duplicateNames` groups on lowercase name. `cashflowByMonth(subs, year)` sums `chargesInRange` for each UTC calendar month, while `rollingCashflow(subs, fromISO, months)` produces a forward renewal-date forecast beginning on the supplied day. `herfindahl` is the sum of squared category shares of active MRR (0 if MRR is 0). `largestCategory` returns `{name, mrr, share}` or null. `budgetGap(subs, monthlyBudget)` returns `{budget, mrr, gap}` with `gap = mrr - budget` (positive means over budget). `stackRank` ranks active subs by monthly MRR desc then name (`share` of total MRR is 0 if MRR is 0). `peakMonth(subs, year)` is `{month, amount}` of the max `cashflowByMonth` total (ties: smallest month). `nextBigCharge` is the largest upcoming charge within N days (ties: earlier date then name; null if none). `weeklyBurn` is `mrr * 12 / 52`. `cycleMix` counts active subs and MRR by weekly/monthly/yearly. `collisionDays` lists upcoming dates with two or more charges. `pauseTopSavings(subs, n)` is the MRR of the top `n` stack-rank rows (`n` floored; below 1 is empty). `quietestMonth` is `{month, amount}` of the min `cashflowByMonth` total (ties: smallest month). `pausedMrr` prices paused rows as if they were active. `categoryRank` ranks active categories by MRR desc then name. `upcomingTotal` sums `upcomingCharges`.

### 5. GitHub Pages demo

The Next app is **not** statically exported. A playable demo lives in `docs/` and is meant to be served from **GitHub Pages → Deploy from a branch → `main` / `docs`**.

Open https://sebby1770.github.io/recurcue/ (or `docs/index.html` locally). Eight sample subscriptions seed `localStorage` key `recurcue-demo-v30`. Existing `subtrack-demo-v22` and `subtrack-demo-v21` data migrates automatically, so the rebrand does not discard anyone's local demo data. The demo includes stack rank (top 5), category rank, cycle mix, collisions, weekly burn, peak and quietest months, next big charge, a **Pause unused** button, a **Pause top 3** button, a **Resume paused** button, a monthly budget input, HHI readout, and CSV import (`name,price,cycle`).

### 6. Run locally

```bash
npm run dev
```

Open http://localhost:3000. Sign up, add a subscription, and try the upgrade flow. Use Stripe's test card `4242 4242 4242 4242` with any future expiry and any CVC.

In a separate terminal, keep `stripe listen` running so webhooks reach your local server.

### 7. Deploy to Vercel

```bash
git init && git add . && git commit -m "initial"
# Push to a new GitHub repo, then:
```

1. Import the repo at https://vercel.com/new
2. Add **all** environment variables from `.env.local` to the Vercel project settings (Settings → Environment Variables)
3. Update `NEXT_PUBLIC_SITE_URL` to your production URL (e.g. `https://your-project.vercel.app`)
4. Update the Stripe webhook endpoint URL to point at your production domain (step 4 above)
5. Add the production URL to **Supabase → Authentication → URL Configuration → Site URL** so email confirmation links work

Deploy. You're live.

### Rebrand migration notes

Version 3.0 renamed the product and repository from **SubTrack** to **RecurCue**. The database schema, Supabase project, Stripe identifiers, and user data are unchanged. After adopting the rename:

- update Supabase's allowed redirect/site URLs and Stripe's webhook endpoint if the public domain changes;
- rename the Stripe product to **RecurCue Pro** in the dashboard (the existing price ID can stay the same);
- update `NEXT_PUBLIC_SITE_URL` in each deployment environment; and
- keep the old GitHub URL in bookmarks only as a redirect—the canonical repository and Pages demo now use `recurcue`.

---

## Project structure

```
app/
  (app)/                  ← protected route group, requires auth
    layout.tsx            ← sidebar shell, fetches user + profile
    dashboard/page.tsx
    subscriptions/page.tsx
    calendar/page.tsx
    analytics/page.tsx
    what-if/page.tsx
    alerts/page.tsx
  api/
    stripe/
      checkout/route.ts   ← creates Stripe Checkout session
      webhook/route.ts    ← updates is_pro on payment events
    subscriptions/
      route.ts            ← GET (list) + POST (create)
      [id]/route.ts       ← validated PATCH + owner-scoped DELETE
  auth/callback/route.ts  ← Supabase email confirmation handler
  page.tsx                ← landing + login
  layout.tsx
  globals.css

components/
  AppShell.tsx            ← sidebar + header + modals
  LandingClient.tsx       ← marketing + auth form
  DashboardClient.tsx
  SubsClient.tsx          ← filter/sort/edit/status/usage/delete + CSV import/export
  CalendarClient.tsx
  AnalyticsClient.tsx     ← renewal cashflow + Pro planning scenarios
  WhatIfClient.tsx        ← stack rank, peak month, next big charge, budget, HHI, unused savings, cashflow
  AlertsClient.tsx        ← duplicates, renewals, inactivity + Pro savings review
  AddModal.tsx
  Paywall.tsx             ← Stripe Checkout trigger

lib/
  supabase/client.ts      ← browser client
  supabase/server.ts      ← server + service-role clients
  stripe.ts
  utils.ts                ← types, formatters, auto-categorization
  forecast.ts             ← MRR/ARR, weeklyBurn, cycleMix, collisionDays, pauseTopSavings, quietestMonth, pausedMrr, categoryRank, upcomingTotal, stackRank, peakMonth, nextBigCharge, herfindahl, largestCategory, budgetGap, cancelUnusedSavings, duplicateNames, cashflowByMonth, nextOccurrence, charges, month grid
  csv.ts                  ← csvEscape, import / export
  subscription-input.ts   ← strict create/patch validation and allowlisting
  forecast.test.ts
  csv.test.ts
  subscription-input.test.ts

docs/                     ← GitHub Pages static demo (main /docs)
  index.html
  styles.css
  app.js
  .nojekyll

proxy.ts                  ← refreshes auth + protects routes
supabase/schema.sql       ← run this in Supabase SQL editor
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

When a user cancels through the existing Stripe Customer Portal action, Stripe sends `customer.subscription.deleted`, and the webhook flips `is_pro` back to `false`.

---

## Going further

**Things to add when you're ready:**
- **Optional AI enrichment**: summarize the deterministic forecast and savings evidence with a clearly labelled model-generated explanation; keep prices, dates, and calculations source-backed.
- **Email/push notifications** for upcoming charges: add a Vercel cron job that runs daily, queries `subscriptions` where `next_charge_date` is within 3 days, and sends emails via Resend.
- **OAuth providers**: enable Google/Apple in Supabase's auth providers — no code changes needed, the existing `signInWithOAuth` just needs a button on the landing page.
- **Automated usage signals**: complement the existing manual “used today” action with an opt-in browser extension or receipt integration.

---

## Notes

- **Test mode vs live mode**: keep Stripe in test mode until you're ready to take real payments. To go live, swap your Stripe keys for live ones (`sk_live_...`) and re-create the Pro product in live mode (test products don't transfer).
- **Free tier limits**: Supabase free tier is plenty for hundreds of users. Vercel hobby tier is fine until you hit serious traffic. Stripe takes ~2.9% + 30¢ per transaction with no monthly fee.
- **Security**: the service-role Supabase key bypasses RLS. It is used only by server-side Stripe checkout/webhook code and is never exposed to the client. Don't import `createServiceClient` from any client component.
