'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { buildIcs, downloadIcs } from '@/lib/ics';
import { Subscription, chargeDatesInMonth, fmt, isActive, toISODate } from '@/lib/utils';
import { useLiveSubs } from '@/lib/store';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

type DayCharge = { date: string; sub: Subscription };

export default function CalendarClient({
  initialSubs,
  isDemo,
  currency,
}: {
  initialSubs: Subscription[];
  isDemo: boolean;
  currency: string;
}) {
  const [subs] = useLiveSubs(initialSubs, isDemo);
  const [cursor, setCursor] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const [selected, setSelected] = useState<string | null>(null);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const charges = useMemo(() => {
    const list: DayCharge[] = [];
    subs.filter(isActive).forEach((sub) => {
      chargeDatesInMonth(sub.next_charge_date, sub.cycle, year, month).forEach((date) => {
        list.push({ date, sub });
      });
    });
    return list;
  }, [subs, year, month]);

  const byDay = useMemo(() => {
    const map: Record<string, DayCharge[]> = {};
    charges.forEach((c) => {
      (map[c.date] ||= []).push(c);
    });
    return map;
  }, [charges]);

  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<number | null> = [...Array(firstDow).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);

  const today = toISODate(new Date());
  const selectedCharges = selected ? byDay[selected] || [] : [];
  const title = cursor.toLocaleString('en-US', { month: 'long', year: 'numeric' });

  const exportIcs = () => {
    downloadIcs('subtrack-charges.ics', buildIcs(subs));
  };

  return (
    <div className="grid lg:grid-cols-3 gap-5">
      <div className="card p-5 lg:col-span-2">
        <div className="flex items-center justify-end mb-3">
          <button type="button" onClick={exportIcs} className="btn-secondary !py-2">
            <Download size={14} /> Export .ics
          </button>
        </div>
        <div className="flex items-center justify-between mb-5">
          <button
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
          >
            <ChevronLeft size={18} />
          </button>
          <h2 className="display text-2xl font-medium">{title}</h2>
          <button
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 mb-2">
          {WEEKDAYS.map((d) => (
            <div key={d} className="text-[11px] uppercase tracking-wider text-slate-400 text-center py-1">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((day, i) => {
            if (!day) return <div key={`e${i}`} className="min-h-[84px]" />;
            const iso = toISODate(new Date(year, month, day));
            const items = byDay[iso] || [];
            const isToday = iso === today;
            const isSel = iso === selected;
            const total = items.reduce((a, c) => a + c.sub.price, 0);
            return (
              <button
                key={iso}
                onClick={() => setSelected(iso)}
                className={`min-h-[84px] rounded-xl p-2 text-left border transition ${
                  isSel
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                    : isToday
                      ? 'border-slate-300 bg-slate-50 dark:border-slate-600 dark:bg-slate-800'
                      : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-xs font-medium">{day}</div>
                {items.length > 0 && (
                  <div className={`mt-1 text-[11px] ${isSel ? 'opacity-80' : 'text-slate-500'}`}>
                    {items.length} · {fmt(total, items[0]?.sub.currency || currency)}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="card p-6">
        <h3 className="font-semibold mb-1">{selected ? selected : 'Pick a day'}</h3>
        <p className="text-xs text-slate-500 mb-4">Charges on this date (rolled from next charge)</p>
        {selected && selectedCharges.length === 0 && <p className="text-sm text-slate-500">No charges on this day.</p>}
        {!selected && <p className="text-sm text-slate-500">Click a day to see what bills.</p>}
        <div className="space-y-3">
          {selectedCharges.map(({ sub }) => (
            <div key={sub.id} className="flex items-start justify-between gap-3">
              <div>
                <div className="font-medium text-sm">{sub.name}</div>
                <div className="text-xs text-slate-500 capitalize">
                  {sub.cycle} · {sub.category}
                </div>
              </div>
              <div className="text-sm font-semibold tabular-nums">{fmt(sub.price, sub.currency || currency)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
