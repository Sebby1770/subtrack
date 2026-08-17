-- Run this in Supabase SQL editor:
-- https://supabase.com/dashboard/project/_/sql
--
-- This script is idempotent — safe to re-run. Existing tables are left
-- alone; existing policies and triggers are dropped and recreated so
-- that edits to this file always take effect on the next run.
--
-- v2.0 adds columns via ALTER TABLE ... IF NOT EXISTS. Re-run this
-- file after upgrading from 1.x.

-- ============ profiles ============
-- One row per user, mirrors auth.users. Tracks Pro status.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  is_pro boolean default false,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  display_name text,
  monthly_budget numeric(12, 2),
  currency text default 'USD',
  created_at timestamptz default now()
);

alter table public.profiles add column if not exists display_name text;
alter table public.profiles add column if not exists monthly_budget numeric(12, 2);
alter table public.profiles add column if not exists currency text default 'USD';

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
  status text default 'active',
  notes text,
  url text,
  currency text default 'USD',
  created_at timestamptz default now()
);

alter table public.subscriptions add column if not exists status text default 'active';
alter table public.subscriptions add column if not exists notes text;
alter table public.subscriptions add column if not exists url text;
alter table public.subscriptions add column if not exists currency text default 'USD';

alter table public.subscriptions drop constraint if exists subscriptions_status_check;
alter table public.subscriptions add constraint subscriptions_status_check
  check (status in ('active', 'paused', 'cancelled'));

create index if not exists subscriptions_user_id_idx on public.subscriptions(user_id);

-- ============ Row Level Security ============
alter table public.profiles enable row level security;
alter table public.subscriptions enable row level security;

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
