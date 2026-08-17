'use client';

import { useEffect, useState } from 'react';
import {
  DEMO_USER_ID,
  loadDemoProfile,
  loadDemoSubs,
  readDemoCookie,
  saveDemoProfile,
  saveDemoSubs,
  type DemoProfile,
} from './demo';
import { applyRollForwardAll } from './cashflow';
import {
  Cycle,
  SubStatus,
  Subscription,
  autoCategorize,
  defaultNextCharge,
  normalizeSubscription,
  todayISO,
} from './utils';

export const DATA_EVENT = 'subtrack:data';

export function isDemoClient(): boolean {
  return readDemoCookie();
}

export function notifyDataChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(DATA_EVENT));
  }
}

export type SubInput = {
  name: string;
  price: number;
  cycle: Cycle;
  category?: string;
  next_charge_date?: string | null;
  last_used_date?: string | null;
  notes?: string | null;
  url?: string | null;
  status?: SubStatus;
  currency?: string;
};

export async function listSubscriptions(isDemo: boolean, initial?: Subscription[]): Promise<Subscription[]> {
  if (isDemo) return applyRollForwardAll(loadDemoSubs());
  if (initial) return applyRollForwardAll(initial);
  const res = await fetch('/api/subscriptions');
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? applyRollForwardAll(data.map((s: Subscription) => normalizeSubscription(s))) : [];
}

export async function createSubscription(input: SubInput, isDemo: boolean): Promise<Subscription> {
  if (isDemo) {
    const sub = normalizeSubscription({
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `demo-${Date.now()}`,
      user_id: DEMO_USER_ID,
      name: input.name,
      price: Number(input.price),
      cycle: input.cycle,
      category: input.category || autoCategorize(input.name),
      next_charge_date: input.next_charge_date || defaultNextCharge(input.cycle),
      last_used_date: input.last_used_date ?? todayISO(),
      notes: input.notes ?? null,
      url: input.url ?? null,
      status: input.status || 'active',
      currency: input.currency || 'USD',
      created_at: new Date().toISOString(),
    });
    const next = [sub, ...loadDemoSubs()];
    saveDemoSubs(next);
    notifyDataChanged();
    return sub;
  }

  const res = await fetch('/api/subscriptions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to create subscription');
  }
  const data = normalizeSubscription(await res.json());
  notifyDataChanged();
  return data;
}

export async function updateSubscription(
  id: string,
  patch: Partial<SubInput> & { mark_used?: boolean },
  isDemo: boolean
): Promise<Subscription | null> {
  if (isDemo) {
    const subs = loadDemoSubs();
    const idx = subs.findIndex((s) => s.id === id);
    if (idx < 0) return null;
    const next = {
      ...subs[idx],
      ...patch,
      last_used_date: patch.mark_used ? todayISO() : patch.last_used_date !== undefined ? patch.last_used_date : subs[idx].last_used_date,
    };
    if (patch.price != null) next.price = Number(patch.price);
    subs[idx] = normalizeSubscription(next);
    saveDemoSubs(subs);
    notifyDataChanged();
    return subs[idx];
  }

  const res = await fetch(`/api/subscriptions/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update subscription');
  }
  const data = normalizeSubscription(await res.json());
  notifyDataChanged();
  return data;
}

export async function deleteSubscription(id: string, isDemo: boolean): Promise<void> {
  if (isDemo) {
    saveDemoSubs(loadDemoSubs().filter((s) => s.id !== id));
    notifyDataChanged();
    return;
  }
  const res = await fetch(`/api/subscriptions/${id}`, { method: 'DELETE' });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to delete subscription');
  }
  notifyDataChanged();
}

export async function saveProfile(patch: Partial<DemoProfile>, isDemo: boolean): Promise<DemoProfile> {
  if (isDemo) {
    const next = saveDemoProfile(patch)!;
    notifyDataChanged();
    return next;
  }
  const res = await fetch('/api/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to save profile');
  }
  const data = await res.json();
  notifyDataChanged();
  return data;
}

export function useLiveSubs(initial: Subscription[], isDemo: boolean) {
  const [subs, setSubs] = useState(() => applyRollForwardAll(initial));

  useEffect(() => {
    if (isDemo) setSubs(applyRollForwardAll(loadDemoSubs()));
  }, [isDemo]);

  useEffect(() => {
    if (!isDemo) setSubs(applyRollForwardAll(initial));
  }, [isDemo, initial]);

  useEffect(() => {
    const onChange = () => {
      if (isDemo) setSubs(applyRollForwardAll(loadDemoSubs()));
    };
    window.addEventListener(DATA_EVENT, onChange);
    return () => window.removeEventListener(DATA_EVENT, onChange);
  }, [isDemo]);

  return [subs, setSubs] as const;
}

export function useLiveProfile(initial: DemoProfile, isDemo: boolean) {
  const [profile, setProfile] = useState(initial);

  useEffect(() => {
    if (isDemo) setProfile(loadDemoProfile());
    const onChange = () => {
      if (isDemo) setProfile(loadDemoProfile());
    };
    window.addEventListener(DATA_EVENT, onChange);
    return () => window.removeEventListener(DATA_EVENT, onChange);
  }, [isDemo]);

  return [profile, setProfile] as const;
}
