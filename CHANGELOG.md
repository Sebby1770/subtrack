# Changelog

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
this project adheres to [Semantic Versioning](https://semver.org/).

## [1.4.0] — 2026-07-04

### Added
- **Spend-forecast chart on the Analytics page**
  (`components/ForecastCard.tsx`) — the OLS forecasting engine
  (`lib/forecast.ts`) is finally rendered in the product: a 6-month projected
  spend line fetched through the **typed RPC endpoint**
  (`POST /api/rpc`, method `subscriptions.forecast` — the JSON twin of
  `proto/subtrack.proto`), with loading/empty/error states and a
  "via /api/rpc" badge. Replaces guesswork next to the trend chart with the
  real model's output.

## [1.3.0] — 2026-07-04

### Added
- **Public `/status` page** — a live system-status dashboard probed from the
  browser every 5s: API liveness and database readiness (with client-measured
  latency and an operational/degraded pill), plus this replica's counters —
  requests and **QPS** (computed from counter deltas), **cache hit ratio**,
  **rate-limited (429) count**, **error count**, and uptime. Linked from the
  landing nav. Exposes no user data.
- **`/api/metrics`** — operational counters as JSON (consumed by `/status`)
  or Prometheus text (`?format=prometheus`) for scrapers, backed by a new
  `lib/metrics.ts` incremented from `withApi()` (requests per route, errors,
  rate-limited) and `cached()` (hits/misses).
- **"Renewals radar" dashboard widget** (`components/LiveRenewals.tsx`) — a
  live upcoming-charges feed consuming the `/api/stream` **Server-Sent Events**
  endpoint, with an automatic **short-polling** fallback and a badge showing
  which transport is active.
- Five new metrics tests (27 total), including Prometheus exposition-format
  validation and the `cached()` integration.

### Fixed
- **Cross-route state was not shared.** Next.js bundles each route separately,
  so the in-process cache, rate-limiter buckets, and metrics counters each
  existed once *per route bundle* — e.g. `POST /api/subscriptions` could not
  invalidate the cache copy used by `/api/rpc`, and per-route rate limits ran
  against private bucket maps. All three singletons now live on `globalThis`
  (the standard Next.js pattern). Found by probing the running server during
  browser verification.

## [1.2.0] — 2026-07-03

### Added
- **Test suite** (`tests/lib.test.ts`, vitest): 22 unit tests covering the
  entire platform layer — the token-bucket **rate limiter** (burst, timed
  refill, capacity clamp, per-key isolation, proxy-header client keys), the
  TTL **cache** (expiry, hit/miss reporting, prefix invalidation), the zod
  **validation** schemas (coercion, trimming, partial updates, error
  flattening), **AES-256-GCM crypto** (round-trip, tamper rejection via the
  auth tag, unconfigured-key behaviour), the OLS **forecast** (flat/rising/
  clamped-at-zero, year-boundary month labels), and the money/category
  **utils**. Time-dependent behaviour is tested with fake timers.
- `npm test` script; CI now runs **typecheck → lint → test → build**.

## [1.1.0] — 2026-07-02

Backend platform release. The product surface is unchanged; underneath, subtrack
gains a hardened API layer, observability, caching, real-time, and the
container/orchestration/serverless scaffolding to run at scale.

### Added
- **Animated UI** (`components/AnimatedContent.tsx`): a scroll/mount reveal
  wrapper (reactbits-style, GSAP) that springs the landing hero, feature list,
  and dashboard cards into view with a stagger. Triggered by an
  IntersectionObserver (reliable through Next hydration) and respects
  `prefers-reduced-motion`.
- **API middleware** (`lib/api.ts` `withApi`): per-request id, structured access
  logging, uniform error handling, and per-caller token-bucket **rate limiting**
  (429 + `Retry-After` / `X-RateLimit-*`).
- **Structured logging** (`lib/logger.ts`) — JSON lines, request-id correlated.
- **Caching** (`lib/cache.ts`) — TTL cache + `cached()`; `Cache-Control` and
  `stale-while-revalidate` on read endpoints.
- **Input validation** with **zod** (`lib/validation.ts`) on create/update.
- **New endpoints**: `/api/health`, `/api/ready` (probes), `/api/stream` (SSE
  renewals), `/api/rpc` (typed RPC), `/api/export` (JSON + AES-256-GCM),
  `/api/analytics/summary` (cached). `PATCH /api/subscriptions/:id` added.
- **Encryption** (`lib/crypto.ts`) — AES-256-GCM for exports/backups.
- **Spend forecasting** (`lib/forecast.ts`) — OLS baseline; TensorFlow path documented.
- **Event bus** (`lib/events.ts`) — publishes `subscription.created`; pluggable
  Kafka/RabbitMQ/SQS driver.
- **Security headers** in `middleware.ts` (HSTS, X-Frame-Options, nosniff, …).
- **Database**: `notes` column, composite + partial indexes, and an RLS-safe
  `subscription_monthly_spend` analytics view in `supabase/schema.sql`.
- **Containers**: multi-stage `Dockerfile` (Next standalone), `.dockerignore`,
  `docker-compose.yml` (app + Postgres + Redis).
- **Kubernetes** (`deploy/k8s/subtrack.yaml`): Deployment, LoadBalancer Service,
  HPA, NetworkPolicy, secrets.
- **Serverless tier** (`serverless/`): Lambda + SQS + S3 + DynamoDB — renewal
  reminders (with a DLQ) and nightly encrypted S3 backups.
- **gRPC contract** (`proto/subtrack.proto`) for the RPC surface.
- **CI/CD**: `.github/workflows/ci.yml` (typecheck + lint + build) and
  `deploy.yml` (Vercel). `.eslintrc.json` added; `typecheck` npm script.
- **Docs**: `ARCHITECTURE.md`, `CONTRIBUTING.md`, this changelog.

### Changed
- `GET /api/subscriptions` is now short-cached; `POST` is validated, emits a
  domain event, and returns `201`.
- **Security**: bumped Next `14.2.13 → 14.2.35` to pick up framework security
  patches. `poweredByHeader` disabled; `output: 'standalone'` for Docker.

### Verified
- `npm run typecheck`, `npm run lint`, and a full `npm run build` all pass
  (15 routes generated, middleware compiled) with placeholder env.

## [1.0.0] — 2026-05-06

### Added
- Initial SaaS: Supabase auth + RLS, subscription CRUD, dashboard/analytics/
  alerts, auto-categorisation, and a Stripe Pro tier with a hardened webhook.
