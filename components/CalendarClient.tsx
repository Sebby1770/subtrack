'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CATEGORY_COLORS, Subscription, fmt } from '@/lib/utils';
import { ChargeEvent, chargesInRange, daysInMonth, monthGrid, toISODate } from '@/lib/forecast';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const pad2 = (n: number) => String(n).padStart(2, '0');

const localTodayISO = () => {
  const n = new Date();
  return toISODate(n.getFullYear(), n.getMonth() + 1, n.getDate());
};

const monthTitle = (year: number, month: number) =>
  new Date(Date.UTC(year, month - 1, 1)).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

export default function CalendarClient({ subs }: { subs: Subscription[] }) {
  const todayISO = localTodayISO();
  const [year, setYear] = useState(() => Number(todayISO.slice(0, 4)));
  const [month, setMonth] = useState(() => Number(todayISO.slice(5, 7)));
  const [selected, setSelected] = useState<string | null>(todayISO);

  const weeks = useMemo(() => monthGrid(year, month), [year, month]);
  const startISO = `${year}-${pad2(month)}-01`;
  const endISO = `${year}-${pad2(month)}-${pad2(daysInMonth(year, month))}`;

  const charges = useMemo(
    () => chargesInRange(subs, startISO, endISO),
    [subs, startISO, endISO]
  );

  const byDate = useMemo(() => {
    const map: Record<string, ChargeEvent[]> = {};
    for (const c of charges) {
      (map[c.date] ||= []).push(c);
    }
    return map;
  }, [charges]);

  const monthTotal = charges.reduce((sum, c) => sum + c.amount, 0);
  const selectedCharges = selected ? byDate[selected] ?? [] : [];
  const selectedInMonth = selected?.startsWith(`${year}-${pad2(month)}-`);

  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(year, month - 1 + delta, 1));
    setYear(d.getUTCFullYear());
    setMonth(d.getUTCMonth() + 1);
  };

  const goToday = () => {
    const iso = localTodayISO();
    setYear(Number(iso.slice(0, 4)));
    setMonth(Number(iso.slice(5, 7)));
    setSelected(iso);
  };

  if (subs.length === 0) {
    return (
      <div className="card p-12 text-center">
        <h3 className="display text-2xl font-medium mb-2">No charges to plot</h3>
        <p className="text-slate-500">Add a subscription to see it on the calendar.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="display text-3xl font-medium">{monthTitle(year, month)}</h2>
          <p className="text-sm text-slate-500 mt-1">
            {charges.length} charge{charges.length !== 1 ? 's' : ''} · {fmt(monthTotal)} this month
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goToday}
            className="text-sm font-medium px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 transition"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition"
            aria-label="Previous month"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition"
            aria-label="Next month"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="card p-4 md:p-5 lg:col-span-2 overflow-x-auto">
          <div className="grid grid-cols-7 gap-1 mb-1">
            {WEEKDAYS.map((d) => (
              <div key={d} className="text-[11px] font-medium uppercase tracking-wider text-slate-400 px-2 py-1">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {weeks.flat().map((day, i) => {
              if (!day) {
                return <div key={`e${i}`} className="min-h-[84px] rounded-xl" />;
              }
              const iso = day.toISOString().slice(0, 10);
              const dayCharges = byDate[iso] ?? [];
              const isToday = iso === todayISO;
              const isSelected = iso === selected;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelected(iso)}
                  className={`min-h-[84px] p-1.5 text-left rounded-xl border transition ${
                    isSelected
                      ? 'border-slate-900 bg-slate-50'
                      : isToday
                        ? 'border-slate-900 bg-white'
                        : 'border-slate-100 bg-white hover:bg-slate-50/80'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full ${
                        isToday ? 'bg-slate-900 text-white' : 'text-slate-700'
                      }`}
                    >
                      {day.getUTCDate()}
                    </span>
                    {dayCharges.length > 0 && (
                      <span className="text-[10px] tabular-nums text-slate-500">{fmt(dayCharges.reduce((a, c) => a + c.amount, 0))}</span>
                    )}
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {dayCharges.slice(0, 3).map((c) => (
                      <div
                        key={`${c.sub.id}-${c.date}`}
                        className="text-[10px] leading-tight truncate px-1 py-0.5 rounded text-white"
                        style={{ background: CATEGORY_COLORS[c.sub.category] || '#cbd5e1' }}
                      >
                        {c.sub.name}
                      </div>
                    ))}
                    {dayCharges.length > 3 && (
                      <div className="text-[10px] text-slate-500 px-1">+{dayCharges.length - 3} more</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="card p-6">
          <h3 className="font-semibold text-slate-900">
            {selectedInMonth && selected
              ? new Date(`${selected}T00:00:00Z`).toLocaleString('en-US', {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  timeZone: 'UTC',
                })
              : 'This month'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            {selectedInMonth
              ? `${selectedCharges.length} charge${selectedCharges.length !== 1 ? 's' : ''}`
              : 'Select a day'}
          </p>
          <div className="space-y-1">
            {(selectedInMonth ? selectedCharges : charges).length === 0 && (
              <p className="text-sm text-slate-500 py-4">No charges on this date.</p>
            )}
            {(selectedInMonth ? selectedCharges : charges.slice(0, 8)).map((c) => (
              <div
                key={`${c.sub.id}-${c.date}`}
                className="flex items-center justify-between py-3 border-b border-slate-100 last:border-0"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-semibold text-white flex-shrink-0"
                    style={{ background: CATEGORY_COLORS[c.sub.category] || '#cbd5e1' }}
                  >
                    {c.sub.name[0]}
                  </div>
                  <div className="min-w-0">
                    <div className="font-medium text-sm text-slate-900 truncate">{c.sub.name}</div>
                    <div className="text-xs text-slate-500 capitalize">
                      {c.date} · {c.sub.cycle}
                    </div>
                  </div>
                </div>
                <div className="font-semibold text-sm tabular-nums ml-3">{fmt(c.amount)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
