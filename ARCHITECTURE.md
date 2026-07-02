# Architecture & concept map

subtrack is a Next.js 14 (App Router) SaaS: Supabase for auth + Postgres, Stripe
for billing. This release adds a real backend platform around that product. The
table below maps every concept from the brief to **where it lives**, honestly
labelled:

- ✅ **implemented** — real, type-checked, build-verified code in this repo
- 🧩 **configured** — a real, valid config/manifest you can apply
- 🗺️ **roadmap** — designed & documented, not yet wired in

## Request path

```
Browser ─► middleware.ts (auth refresh + security headers)
        ─► app/api/*/route.ts
              └─ withApi(): request id · JSON logs · error handling · rate limit
                    └─ zod validation ─► Supabase (RLS) ─► cache ─► response
                                              └─ publishEvent() ─► event bus
```

Everything a request needs is synchronous and on Vercel/Node. Everything
time-based or fan-out (reminders, backups) is in `serverless/` on Lambda.

## Concept map

| Concept | Status | Where / how |
|---|---|---|
| **Rate limiting** | ✅ | `lib/rate-limit.ts` token bucket, applied via `withApi`; 429 + `Retry-After` |
| **Error logging** | ✅ | `lib/logger.ts` structured JSON logs, request-id correlated |
| **Caching proxy** | ✅ | `lib/cache.ts` TTL cache + `Cache-Control`/`stale-while-revalidate` headers |
| **Web sockets / long polling** | ✅ | `/api/stream` Server-Sent Events; short-poll via `/api/subscriptions` |
| **RPC** | ✅ | `/api/rpc` typed dispatch; gRPC contract in `proto/subtrack.proto` |
| **Encryption** | ✅ | `lib/crypto.ts` AES-256-GCM; `/api/export?encrypted=1`; nightly S3 backup |
| **Firewall** | ✅🧩 | Security headers in `middleware.ts`; k8s `NetworkPolicy` in `deploy/k8s/` |
| **Database / Optimisation** | ✅ | Composite + partial indexes and an RLS-safe analytics view in `schema.sql` |
| **QPS / throughput / availability** | ✅🧩 | `/api/health` + `/api/ready`; HPA + probes in `deploy/k8s/` |
| **TensorFlow** | ✅🗺️ | `lib/forecast.ts` (OLS baseline today; a Keras model is the documented next step) |
| **Serverless / Lambda** | 🧩 | `serverless/` — `renewalReminder`, `reminderWorker`, `dailyBackup` |
| **SQS** | 🧩 | Reminder queue + DLQ in `serverless/serverless.yml` |
| **S3** | 🧩 | Encrypted nightly export bucket (`serverless/src/daily-backup.ts`) |
| **DynamoDB** | 🧩 | `subtrack-ratelimit` table — the distributed version of the limiter |
| **Kafka / RabbitMQ** | ✅🗺️ | `lib/events.ts` publisher interface (console today; MSK/Rabbit/SQS drivers) |
| **Containerisation / Docker** | 🧩 | Multi-stage `Dockerfile` (Next standalone) + `.dockerignore` |
| **Docker Staging** | 🧩 | `docker-compose.yml` — app + Postgres + Redis |
| **Kubernetes / Load balancer** | 🧩 | `deploy/k8s/subtrack.yaml` — Deployment, LoadBalancer Service, HPA, NetworkPolicy |
| **CI/CD / deployments** | 🧩 | `.github/workflows/ci.yml` (typecheck/lint/build) + `deploy.yml` (Vercel) |
| **CLOUD** | ✅🧩 | Vercel (web) + Supabase (DB) today; AWS async tier in `serverless/` |
| **Embedded database** | 🗺️ | Postgres via `docker-compose` for local dev; SQLite option noted for offline |
| **Sharding / partitioning** | 🗺️ | Range-partition by `created_at`, shard by `hash(user_id)` — `schema.sql` notes |
| **FTP** | 🗺️ | SFTP mirror of the encrypted S3 backups (`serverless/README.md`) |
| **git / github / cherry pick** | 🧩 | This repo + CI; branch/PR/cherry-pick recipe in `CONTRIBUTING.md` |
| **PyCharm** | — | This is a TypeScript app; developed in VS Code / WebStorm |

## Why in-process, not Redis, today?

The rate limiter and cache are in-process on purpose: zero infra for a
single-instance deploy, and a clean interface. Behind a load balancer with
multiple replicas you swap the implementation for Redis/Upstash (shared cache +
buckets) or the DynamoDB table already defined in `serverless/serverless.yml` —
the call sites in the route handlers don't change. That's the honest scaling
path, and the seams are already in place.
