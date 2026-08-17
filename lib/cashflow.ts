import {
  Cycle,
  Subscription,
  advanceChargeDate,
  isActive,
  toISODate,
} from './utils';

export type ChargeEvent = { date: string; sub: Subscription };

export function nameKey(name: string): string {
  return (name || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

export function annualize(sub: Pick<Subscription, 'price' | 'cycle'>): number {
  if (sub.cycle === 'weekly') return sub.price * 52;
  if (sub.cycle === 'yearly') return sub.price;
  return sub.price * 12;
}

export function rollForward(
  nextCharge: string | null | undefined,
  cycle: Cycle,
  today: Date
): string | null {
  if (!nextCharge) return null;
  const todayStr = toISODate(today);
  let cursor = nextCharge;
  let guard = 0;
  while (cursor < todayStr && guard++ < 800) {
    const next = advanceChargeDate(cursor, cycle);
    if (next <= cursor) break;
    cursor = next;
  }
  return cursor;
}

export function applyRollForward(sub: Subscription, today: Date): Subscription {
  if (!isActive(sub) || !sub.next_charge_date) return sub;
  const rolled = rollForward(sub.next_charge_date, sub.cycle, today);
  if (!rolled || rolled === sub.next_charge_date) return sub;
  return { ...sub, next_charge_date: rolled };
}

export function applyRollForwardAll(subs: Subscription[], today = new Date()): Subscription[] {
  return subs.map((s) => applyRollForward(s, today));
}

export function chargesInWindow(subs: Subscription[], days: number, today: Date): ChargeEvent[] {
  const start = toISODate(today);
  const end = toISODate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + days));
  const events: ChargeEvent[] = [];

  subs.filter(isActive).forEach((sub) => {
    let cursor = rollForward(sub.next_charge_date, sub.cycle, today);
    let guard = 0;
    while (cursor && cursor <= end && guard++ < 800) {
      if (cursor >= start) events.push({ date: cursor, sub });
      const next = advanceChargeDate(cursor, sub.cycle);
      if (next <= cursor) break;
      cursor = next;
    }
  });

  return events.sort((a, b) => a.date.localeCompare(b.date) || a.sub.name.localeCompare(b.sub.name));
}

export function sumWindow(subs: Subscription[], days: number, today: Date): number {
  return chargesInWindow(subs, days, today).reduce((total, event) => total + event.sub.price, 0);
}
