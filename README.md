# SubTrack

A production-ready SaaS for tracking and managing subscriptions. Built with Next.js 14 (App Router), Supabase (auth + DB), Stripe (payments), Tailwind CSS, and Recharts.

**Live features:**
- Email/password auth via Supabase
- Per-user subscription tracking with row-level security
- Dashboard with monthly totals, upcoming charges, category breakdown
- Spending analytics (trend chart, category bars)
- Smart alerts (duplicates, unused, upcoming renewals)
- Auto-categorization of new subscriptions
- $5/mo Pro tier via Stripe Checkout, gated AI features
- Mobile responsive

## Platform & operations (v1.1)

The product is unchanged; underneath it now has a real backend platform. See
[ARCHITECTURE.md](ARCHITECTURE.md) for how each concept maps to code, and
[CHANGELOG.md](CHANGELOG.md) for the full list.

- **Hardened API layer** — every route runs through `withApi()`: a request id,
  structured JSON access logs, consistent error handling, and **per-caller
  token-bucket rate limiting** (429 + `Retry-After`).
- **Validation** — request bodies are validated with **zod** (`lib/validation.ts`).
- **Caching** — an in-process TTL cache (`lib/cache.ts`) fronts the list and
  analytics reads, with `Cache-Control` / `stale-while-revalidate` headers.
- **New endpoints** — `/api/health` + `/api/ready` (probes), `/api/stream`
  (SSE renewals feed), `/api/rpc` (typed RPC; see `proto/subtrack.proto`),
  `/api/export?encrypted=1` (AES-256-GCM export), `/api/analytics/summary`.
- **Security headers** in `middleware.ts` (HSTS, X-Frame-Options, nosniff, …).
- **Spend forecasting** (`lib/forecast.ts`) and a domain **event bus**
  (`lib/events.ts`, `subscription.created`).
- **DB optimisation** — composite/partial indexes + an RLS-safe analytics view
  in `supabase/schema.sql`.
- **Runs anywhere** — multi-stage `Dockerfile` (standalone output),
  `docker-compose.yml` (app + Postgres + Redis), Kubernetes manifests
  (`deploy/k8s/`), and a **serverless** async tier (`serverless/` — Lambda +
  SQS + S3 + DynamoDB) for reminders and encrypted backups.
- **CI/CD** — GitHub Actions typecheck + lint + build, and a Vercel deploy
  workflow. Framework bumped to the patched Next `14.2.35`.

---

## Setup

You'll need accounts on **Supabase**, **Stripe**, and **Vercel** (all free to start). Total setup time: 30–60 minutes.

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
3. Open the **SQL Editor**, paste the contents of `supabase/schema.sql`, and run it. This creates the `profiles` and `subscriptions` tables, RLS policies, and an auto-profile-on-signup trigger.
4. Go to **Authentication → Providers** and make sure Email is enabled. For local dev you can disable "Confirm email" so signups work without inbox round-trips.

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

### 4. Run locally

```bash
npm run dev
```

Open http://localhost:3000. Sign up, add a subscription, and try the upgrade flow. Use Stripe's test card `4242 4242 4242 4242` with any future expiry and any CVC.

In a separate terminal, keep `stripe listen` running so webhooks reach your local server.

### 5. Deploy to Vercel

```bash
git init && git add . && git commit -m "initial"
# Push to a new GitHub repo, then:
```

1. Import the repo at https://vercel.com/new
2. Add **all** environment variables from `.env.local` to the Vercel project settings (Settings → Environment Variables)
3. Update `NEXT_PUBLIC_SITE_URL` to your production URL (e.g. `https://subtrack.vercel.app`)
4. Update the Stripe webhook endpoint URL to point at your production domain (step 4 above)
5. Add the production URL to **Supabase → Authentication → URL Configuration → Site URL** so email confirmation links work

Deploy. You're live.

---

## Project structure

```
app/
  (app)/                  ← protected route group, requires auth
    layout.tsx            ← sidebar shell, fetches user + profile
    dashboard/page.tsx
    subscriptions/page.tsx
    analytics/page.tsx
    alerts/page.tsx
  api/
    stripe/
      checkout/route.ts   ← creates Stripe Checkout session
      portal/route.ts     ← Stripe customer portal
      webhook/route.ts    ← updates is_pro on payment events
    subscriptions/
      route.ts            ← GET (list, cached) + POST (create, validated)
      [id]/route.ts       ← PATCH (update) + DELETE
    analytics/summary/route.ts ← cached spend roll-up
    rpc/route.ts          ← typed RPC (summary, forecast)
    stream/route.ts       ← Server-Sent Events (renewals)
    export/route.ts       ← JSON / AES-256-GCM export
    health/route.ts       ← liveness probe
    ready/route.ts        ← readiness probe (DB check)
  auth/callback/route.ts  ← Supabase email confirmation handler
  page.tsx                ← landing + login
  layout.tsx
  globals.css

components/
  AppShell.tsx            ← sidebar + header + modals
  LandingClient.tsx       ← marketing + auth form
  DashboardClient.tsx
  SubsClient.tsx
  AnalyticsClient.tsx     ← Pro-gated AI predictions
  AlertsClient.tsx        ← Pro-gated AI suggestions
  AddModal.tsx
  Paywall.tsx             ← Stripe Checkout trigger

lib/
  supabase/client.ts      ← browser client
  supabase/server.ts      ← server + service-role clients
  stripe.ts
  utils.ts                ← types, formatters, auto-categorization
  api.ts                  ← withApi(): request id, logging, errors, rate limit
  logger.ts               ← structured JSON logging
  rate-limit.ts           ← token-bucket limiter
  cache.ts                ← TTL cache + cached() helper
  validation.ts           ← zod request schemas
  crypto.ts               ← AES-256-GCM encrypt/decrypt
  forecast.ts             ← spend forecasting (TF path documented)
  events.ts               ← domain event bus (Kafka/RabbitMQ/SQS pluggable)

middleware.ts             ← auth refresh + route protection + security headers
supabase/schema.sql       ← tables, RLS, indexes, analytics view
proto/subtrack.proto      ← gRPC contract for the RPC surface
deploy/k8s/               ← Kubernetes manifests
serverless/               ← Lambda + SQS + S3 + DynamoDB async tier
Dockerfile, docker-compose.yml
.github/workflows/        ← CI (typecheck/lint/build) + Vercel deploy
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

When a user cancels (via Stripe's customer portal — you can add a link to it later), Stripe sends `customer.subscription.deleted`, and the webhook flips `is_pro` back to `false`.

---

## Security & legal

Hardening added for a paid launch — "don't get hacked, don't get sued":

- **Row-Level Security everywhere.** Every table has RLS with per-user policies
  (`auth.uid() = user_id`, including `INSERT … WITH CHECK`), so one account can
  never read or write another's rows; the analytics view uses `security_invoker`.
- **Service-role key is server-only.** It lives in `SUPABASE_SERVICE_ROLE_KEY`,
  is used only in server routes (webhook, account deletion), and is never sent to
  the browser. Nothing sensitive is committed — `.env.local` is gitignored.
- **Billing is tamper-proof and replay-safe.** `is_pro` is set **only** from
  Stripe webhook events whose signature we verify — never from client input, and
  the price is chosen server-side. Every event id is recorded in `stripe_events`
  and rolled back on handler failure, so Stripe's at-least-once redelivery can
  neither double-apply a change nor drop a paid upgrade.
- **Content-Security-Policy + HSTS + frame/nosniff/permissions headers** on every
  response (`middleware.ts`), plus auth-gated protected routes.
- **Validated input + rate limiting.** Mutations are validated with zod; every
  API route is rate-limited — distributed via Upstash Redis when
  `UPSTASH_REDIS_REST_URL`/`_TOKEN` are set (shared across replicas), in-memory
  otherwise.
- **GDPR built in.** The **Account** page lets users export all of their data and
  permanently delete their account and its data (`app/api/account`).
- **Legal pages** ship at `/terms`, `/privacy`, and `/refunds`, linked in the
  footer. They are practical starting points — have a lawyer review them before
  public paid launch.

---

## Going further

**Things to add when you're ready:**
- **Stripe customer portal**: one extra API route + button so users can manage/cancel their subscription themselves. ~20 lines of code.
- **Real AI features**: replace the heuristic categorization and predictions with calls to the Anthropic or OpenAI API. The places to change are in `lib/utils.ts` (`autoCategorize`) and the prediction blocks in `AnalyticsClient.tsx` / `AlertsClient.tsx`.
- **Email/push notifications** for upcoming charges: add a Vercel cron job that runs daily, queries `subscriptions` where `next_charge_date` is within 3 days, and sends emails via Resend.
- **OAuth providers**: enable Google/Apple in Supabase's auth providers — no code changes needed, the existing `signInWithOAuth` just needs a button on the landing page.
- **Usage tracking**: add a `last_used_date` updater (e.g. a browser extension or manual button) to make the "unused" detection meaningful.

---

## Notes

- **Test mode vs live mode**: keep Stripe in test mode until you're ready to take real payments. To go live, swap your Stripe keys for live ones (`sk_live_...`) and re-create the Pro product in live mode (test products don't transfer).
- **Free tier limits**: Supabase free tier is plenty for hundreds of users. Vercel hobby tier is fine until you hit serious traffic. Stripe takes ~2.9% + 30¢ per transaction with no monthly fee.
- **Security**: the service-role Supabase key bypasses RLS. It's only used in `/api/stripe/webhook` and never exposed to the client. Don't import `createServiceClient` from any client component.
