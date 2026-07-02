# Contributing to subtrack

## Setup & checks (what CI runs)

```sh
npm install
npm run typecheck      # tsc --noEmit
npm run lint           # next lint
npm run build          # full production build (needs placeholder env — see CI)
```

For a local run you need Supabase + Stripe env (see `.env.local.example` and the
README). `docker compose up --build` brings up the app + Postgres + Redis.

## Conventions

- **API routes** go through `withApi()` (`lib/api.ts`) so they all get a request
  id, logging, error handling and rate limiting for free.
- **Validate every mutation** with a zod schema in `lib/validation.ts`.
- **Never** import `createServiceClient` into a client component — it bypasses RLS.
- Reads that are expensive or hot should go through `cached()` and set
  `Cache-Control`.
- Update `CHANGELOG.md` (and `ARCHITECTURE.md` if you add a capability) in the
  same PR.

## Branch & PR workflow

1. `git switch -c feat/thing` off `main`.
2. Keep CI green (typecheck + lint + build).
3. Open a PR; deploys to Vercel happen on merge to `main`.

### Cherry-picking a hotfix to a release branch

```sh
git switch release/1.1
git cherry-pick -x <commit-sha>   # -x records the source SHA
git push
```

## The serverless tier

`serverless/` is a separate deployable (excluded from the app's `tsconfig.json`).
Work on it from inside that folder: `cd serverless && npm install`.
