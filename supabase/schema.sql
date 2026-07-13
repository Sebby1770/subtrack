-- Run this in Supabase SQL editor:
-- https://supabase.com/dashboard/project/_/sql
--
-- This script is idempotent — safe to re-run. Existing tables are left
-- alone; existing policies and triggers are dropped and recreated so
-- that edits to this file always take effect on the next run.

-- ============ profiles ============
-- One row per user, mirrors auth.users. Tracks Pro status.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  is_pro boolean default false,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  created_at timestamptz default now()
);

-- ============ subscriptions ============
-- A user's tracked subscriptions (Netflix, Spotify, etc.)
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  price numeric(10, 2) not null,
  cycle text not null check (cycle in ('weekly', 'monthly', 'yearly')),
  category text default 'Other',
  next_charge_date date,
  last_used_date date,
  created_at timestamptz default now()
);

create index if not exists subscriptions_user_id_idx on public.subscriptions(user_id);

-- Optional free-text notes (may be encrypted at the app layer; see lib/crypto.ts).
alter table public.subscriptions add column if not exists notes text;

-- ============ Query optimisation ============
-- The alerts page runs `where user_id = ? order by next_charge_date`. This
-- composite index serves both the filter and the ordering with no extra sort.
create index if not exists subscriptions_user_next_charge_idx
  on public.subscriptions (user_id, next_charge_date);

-- Partial index for the hot path — rows that actually have an upcoming charge.
create index if not exists subscriptions_upcoming_idx
  on public.subscriptions (next_charge_date)
  where next_charge_date is not null;

-- ============ Analytics view ============
-- Pre-shaped monthly spend per user/category for the dashboard. `security_invoker`
-- makes the view honour the querying user's RLS (Postgres 15+/Supabase), so it
-- only ever exposes that user's rows. Promote to a materialized view + scheduled
-- refresh if it becomes a hot path.
create or replace view public.subscription_monthly_spend
  with (security_invoker = true) as
select
  user_id,
  category,
  sum(
    case cycle
      when 'yearly' then price / 12.0
      when 'weekly' then price * 4.33
      else price
    end
  ) as monthly_spend
from public.subscriptions
group by user_id, category;

-- Scaling notes (documented, not applied — one Postgres comfortably runs this):
--   * PARTITIONING: at high row counts, range-partition `subscriptions` by
--     created_at (monthly) so cold data can be pruned or archived cheaply.
--   * SHARDING: for multi-tenant scale-out, shard by hash(user_id) across
--     databases; the user_id-scoped RLS and indexes above keep every query
--     shard-local. See ARCHITECTURE.md.

-- ============ stripe_events (webhook idempotency) ============
-- Records every Stripe event id we have processed so at-least-once webhook
-- redelivery cannot double-apply a billing change. Only the service role (used
-- by the webhook route) ever touches this table.
create table if not exists public.stripe_events (
  id text primary key,            -- Stripe event id (evt_...)
  type text not null,
  processed_at timestamptz default now()
);

-- ============ Row Level Security ============
alter table public.profiles enable row level security;
alter table public.subscriptions enable row level security;
-- RLS on with no policies = deny all to anon/authenticated; the service-role
-- webhook client bypasses RLS, so only the server can read/write event ids.
alter table public.stripe_events enable row level security;

-- profiles: users can read/update their own row only
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);

-- subscriptions: users can fully manage their own rows only
drop policy if exists "Users can view own subscriptions" on public.subscriptions;
create policy "Users can view own subscriptions"
  on public.subscriptions for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own subscriptions" on public.subscriptions;
create policy "Users can insert own subscriptions"
  on public.subscriptions for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own subscriptions" on public.subscriptions;
create policy "Users can update own subscriptions"
  on public.subscriptions for update using (auth.uid() = user_id);

drop policy if exists "Users can delete own subscriptions" on public.subscriptions;
create policy "Users can delete own subscriptions"
  on public.subscriptions for delete using (auth.uid() = user_id);

-- ============ Auto-create profile on signup ============
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
