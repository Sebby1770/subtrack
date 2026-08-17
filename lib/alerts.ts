import { annualize, nameKey } from './cashflow';
import {
  Subscription,
  daysBetween,
  daysSince,
  fmt,
  isActive,
  toMonthly,
} from './utils';

export type AlertKind = 'unused' | 'renewing-soon' | 'duplicate' | 'over-budget' | 'same-service' | 'annualize';

export type WhatIfReason = 'unused' | 'same-service';

export type WhatIfCandidate = {
  sub: Subscription;
  reasons: WhatIfReason[];
};

export interface SpendAlert {
  id: string;
  kind: AlertKind;
  title: string;
  message: string;
  subscriptionIds: string[];
  amount?: number;
}

export function buildAlerts(subs: Subscription[], budget?: number | null): SpendAlert[] {
  const alerts: SpendAlert[] = [];
  const active = subs.filter(isActive);

  const unused = active.filter((s) => s.last_used_date && daysSince(s.last_used_date) > 30);
  unused.forEach((s) => {
    const ago = daysSince(s.last_used_date);
    alerts.push({
      id: `unused-${s.id}`,
      kind: 'unused',
      title: `${s.name} appears unused`,
      message: `Last activity ${ago} day${ago !== 1 ? 's' : ''} ago. You're paying ${fmt(toMonthly(s), s.currency)}/mo for this.`,
      subscriptionIds: [s.id],
      amount: toMonthly(s),
    });
  });

  const renewing = active.filter((s) => {
    if (!s.next_charge_date) return false;
    const d = daysBetween(s.next_charge_date);
    return d >= 0 && d <= 7;
  });
  renewing.forEach((s) => {
    const d = daysBetween(s.next_charge_date);
    alerts.push({
      id: `soon-${s.id}`,
      kind: 'renewing-soon',
      title: `${s.name} renews soon`,
      message: `${fmt(s.price, s.currency)} will be charged in ${d} day${d !== 1 ? 's' : ''}.`,
      subscriptionIds: [s.id],
      amount: s.price,
    });
  });

  const byCat: Record<string, Subscription[]> = {};
  active.forEach((s) => {
    const cat = s.category || 'Other';
    (byCat[cat] ||= []).push(s);
  });
  Object.entries(byCat).forEach(([cat, group]) => {
    if (group.length < 2) return;
    const extra = group.slice(1).reduce((a, s) => a + toMonthly(s), 0);
    alerts.push({
      id: `dup-${cat}`,
      kind: 'duplicate',
      title: `Possible duplicate ${cat.toLowerCase()} services`,
      message: `You have ${group.length} ${cat.toLowerCase()} subscriptions: ${group.map((s) => s.name).join(', ')}. Consider consolidating to save ${fmt(extra)}/mo.`,
      subscriptionIds: group.map((s) => s.id),
      amount: extra,
    });
  });

  if (budget != null && budget > 0) {
    const monthly = active.reduce((a, s) => a + toMonthly(s), 0);
    if (monthly > budget) {
      const over = monthly - budget;
      alerts.push({
        id: 'over-budget',
        kind: 'over-budget',
        title: 'Over monthly budget',
        message: `Active subscriptions total ${fmt(monthly)}/mo, ${fmt(over)} over your ${fmt(budget)} budget.`,
        subscriptionIds: active.map((s) => s.id),
        amount: over,
      });
    }
  }

  const byName: Record<string, Subscription[]> = {};
  active.forEach((s) => {
    const key = nameKey(s.name);
    if (!key) return;
    (byName[key] ||= []).push(s);
  });
  Object.entries(byName).forEach(([key, group]) => {
    if (group.length < 2) return;
    const extra = group.slice(1).reduce((a, s) => a + toMonthly(s), 0);
    alerts.push({
      id: `same-${key}`,
      kind: 'same-service',
      title: `Multiple ${group[0].name} subscriptions`,
      message: `You have ${group.length} subscriptions that look like the same service: ${group.map((s) => s.name).join(', ')}. Extra copies cost ${fmt(extra)}/mo.`,
      subscriptionIds: group.map((s) => s.id),
      amount: extra,
    });
  });

  active.forEach((s) => {
    if (s.cycle !== 'weekly' && s.cycle !== 'monthly') return;
    const yearly = annualize(s);
    if (yearly <= 200) return;
    const yearlyPlan = yearly * (10 / 12);
    if (yearlyPlan >= yearly) return;
    const save = yearly - yearlyPlan;
    alerts.push({
      id: `annualize-${s.id}`,
      kind: 'annualize',
      title: `${s.name} might be cheaper yearly`,
      message: `Paying ${s.cycle} — a yearly plan at 10/12 of annual run-rate would save ~${fmt(save, s.currency)} (heuristic).`,
      subscriptionIds: [s.id],
      amount: save,
    });
  });

  return alerts;
}

export function whatIfCandidates(subs: Subscription[]): WhatIfCandidate[] {
  const active = subs.filter(isActive);
  const unusedIds = new Set(
    active.filter((s) => s.last_used_date && daysSince(s.last_used_date) > 30).map((s) => s.id)
  );

  const extraIds = new Set<string>();
  const byName: Record<string, Subscription[]> = {};
  active.forEach((s) => {
    const key = nameKey(s.name);
    if (!key) return;
    (byName[key] ||= []).push(s);
  });
  Object.values(byName).forEach((group) => {
    if (group.length < 2) return;
    group.slice(1).forEach((s) => extraIds.add(s.id));
  });

  return active
    .filter((s) => unusedIds.has(s.id) || extraIds.has(s.id))
    .map((sub) => {
      const reasons: WhatIfReason[] = [];
      if (unusedIds.has(sub.id)) reasons.push('unused');
      if (extraIds.has(sub.id)) reasons.push('same-service');
      return { sub, reasons };
    });
}
