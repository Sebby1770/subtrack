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
  price numeric(10, 2) not null constraint subscriptions_price_nonnegative check (price >= 0),
  cycle text not null check (cycle in ('weekly', 'monthly', 'yearly')),
  category text default 'Other',
  next_charge_date date,
  last_used_date date,
  status text default 'active' constraint subscriptions_status_valid check (status in ('active', 'paused', 'canceled')),
  notes text,
  created_at timestamptz default now()
);

create index if not exists subscriptions_user_id_idx on public.subscriptions(user_id);
create index if not exists subscriptions_user_next_charge_idx
  on public.subscriptions(user_id, next_charge_date)
  where status = 'active';

-- CREATE TABLE IF NOT EXISTS does not add constraints to an existing install.
-- NOT VALID still protects new/updated rows without making this upgrade fail on
-- legacy data; operators can clean old rows and validate the constraints later.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'subscriptions_price_nonnegative'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_price_nonnegative check (price >= 0) not valid;
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'subscriptions_status_valid'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_status_valid
      check (status in ('active', 'paused', 'canceled')) not valid;
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'subscriptions_name_length'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_name_length
      check (char_length(btrim(name)) between 1 and 120) not valid;
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'subscriptions_category_length'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_category_length
      check (category is null or char_length(btrim(category)) between 1 and 60) not valid;
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'subscriptions_notes_length'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_notes_length
      check (notes is null or char_length(notes) <= 2000) not valid;
  end if;
end $$;

-- ============ Row Level Security ============
alter table public.profiles enable row level security;
alter table public.subscriptions enable row level security;

-- Data API exposure is explicit. Supabase no longer auto-exposes new public
-- tables, and least-privilege grants make the RLS boundary easier to audit.
revoke all on table public.profiles from anon, authenticated;
revoke all on table public.subscriptions from anon, authenticated;
grant select on table public.profiles to authenticated;
grant select, insert, update, delete on table public.subscriptions to authenticated;

-- profiles: users can read their own row. Entitlement and Stripe fields are
-- server-managed with the service-role client; browser sessions cannot mutate them.
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can update own profile" on public.profiles;

-- subscriptions: users can fully manage their own rows only
drop policy if exists "Users can view own subscriptions" on public.subscriptions;
create policy "Users can view own subscriptions"
  on public.subscriptions for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own subscriptions" on public.subscriptions;
create policy "Users can insert own subscriptions"
  on public.subscriptions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own subscriptions" on public.subscriptions;
create policy "Users can update own subscriptions"
  on public.subscriptions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own subscriptions" on public.subscriptions;
create policy "Users can delete own subscriptions"
  on public.subscriptions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============ Auto-create profile on signup ============
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$ language plpgsql security definer set search_path = '';

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2.0.0 additive columns for existing databases (CREATE TABLE IF NOT EXISTS
-- above does not alter already-created tables)
alter table public.subscriptions add column if not exists status text default 'active';
alter table public.subscriptions add column if not exists notes text;
