'use client';

import { useMemo, useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { Calendar } from 'lucide-react';
import { chargesInWindow, sumWindow } from '@/lib/cashflow';
import {
  Subscription,
  toMonthly,
  fmt,
  CATEGORY_COLORS,
  daysBetween,
  daysSince,
  isActive,
  parseISODate,
} from '@/lib/utils';
import { useLiveSubs } from '@/lib/store';
import { useTheme } from './ThemeProvider';

export default function DashboardClient({
  subs: initialSubs,
  isDemo,
  budget,
  currency,
}: {
  subs: Subscription[];
  isDemo: boolean;
  budget: number | null;
  currency: string;
}) {
  const [subs] = useLiveSubs(initialSubs, isDemo);
  const [annual, setAnnual] = useState(false);
  const { isDark } = useTheme();
  const active = subs.filter(isActive);

  const monthlyTotal = active.reduce((a, s) => a + toMonthly(s), 0);
  const yearlyTotal = monthlyTotal * 12;
  const headline = annual ? yearlyTotal : monthlyTotal;

  const duplicates = useMemo(() => {
    const byCat: Record<string, Subscription[]> = {};
    active.forEach((s) => {
      (byCat[s.category] ||= []).push(s);
    });
    return Object.values(byCat).filter((arr) => arr.length > 1);
  }, [active]);

  const unused = active.filter((s) => s.last_used_date && daysSince(s.last_used_date) > 30);
  const wastedMonthly = unused.reduce((a, s) => a + toMonthly(s), 0);

  const today = new Date();
  const next7Events = chargesInWindow(subs, 7, today);
  const next7Total = sumWindow(subs, 7, today);
  const upcomingEvents = chargesInWindow(subs, 30, today);
  const next30Total = sumWindow(subs, 30, today);
  const upcoming = upcomingEvents.slice(0, 6);

  const pieData = useMemo(() => {
    const map: Record<string, number> = {};
    active.forEach((s) => {
      map[s.category] = (map[s.category] || 0) + toMonthly(s);
    });
    return Object.entries(map).map(([name, value]) => ({ name, value: +value.toFixed(2) }));
  }, [active]);

  const budgetPct = budget && budget > 0 ? Math.min(100, (monthlyTotal / budget) * 100) : 0;
  const overBudget = budget != null && budget > 0 && monthlyTotal > budget;

  if (subs.length === 0) {
    return (
      <div className="card p-12 text-center">
        <h3 className="display text-2xl font-medium mb-2">Welcome to SubTrack</h3>
        <p className="text-slate-500 mb-6">Add your first subscription to get started.</p>
        <p className="text-xs text-slate-400">Click &ldquo;Add subscription&rdquo; in the top-right corner.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-sm">
          <button
            onClick={() => setAnnual(false)}
            className={`px-3 py-1.5 rounded-md ${!annual ? 'bg-white dark:bg-slate-700 shadow-sm font-medium' : 'text-slate-500'}`}
          >
            Monthly
          </button>
          <button
            onClick={() => setAnnual(true)}
            className={`px-3 py-1.5 rounded-md ${annual ? 'bg-white dark:bg-slate-700 shadow-sm font-medium' : 'text-slate-500'}`}
          >
            Annual
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-5">
        <StatCard
          label={annual ? 'Annual spend' : 'Monthly spend'}
          value={fmt(headline, currency)}
          sub={`${active.length} active · ${subs.length} total`}
          accent
        />
        <StatCard label="Yearly projection" value={fmt(yearlyTotal, currency)} sub={`${subs.length} subscriptions`} />
        <StatCard
          label="Next 7 days cash out"
          value={fmt(next7Total, currency)}
          sub={`${next7Events.length} charge${next7Events.length !== 1 ? 's' : ''}`}
        />
        <StatCard
          label="Next 30 days cash out"
          value={fmt(next30Total, currency)}
          sub={`${upcoming.length} upcoming event${upcoming.length !== 1 ? 's' : ''}`}
        />
        <StatCard
          label="Potential savings"
          value={fmt(wastedMonthly, currency)}
          sub={`${unused.length} unused`}
          warn={unused.length > 0}
        />
        <StatCard
          label="Duplicates found"
          value={String(duplicates.length)}
          sub="overlapping services"
          warn={duplicates.length > 0}
        />
      </div>

      {budget != null && budget > 0 && (
        <div className="card p-5">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="font-semibold text-sm">Monthly budget</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {fmt(monthlyTotal, currency)} of {fmt(budget, currency)}
                {overBudget ? ' · over budget' : ''}
              </p>
            </div>
            <span className={`text-sm font-medium tabular-nums ${overBudget ? 'text-amber-600' : 'text-slate-500'}`}>
              {budgetPct.toFixed(0)}%
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${overBudget ? 'bg-amber-500' : 'bg-slate-900 dark:bg-slate-100'}`}
              style={{ width: `${budgetPct}%` }}
            />
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="card p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">Next 30 days cash out</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {fmt(next30Total, currency)} across the next six charge events
              </p>
            </div>
            <Calendar size={18} className="text-slate-400" />
          </div>
          <div className="space-y-1">
            {upcoming.length === 0 && <p className="text-sm text-slate-500 py-4">No upcoming charges scheduled.</p>}
            {upcoming.map(({ date, sub: s }) => {
              const days = daysBetween(date);
              const label = parseISODate(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
              return (
                <div key={`${s.id}-${date}`} className="flex items-center justify-between py-3 border-b border-slate-100 dark:border-slate-800 last:border-0">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-semibold text-white"
                      style={{ background: CATEGORY_COLORS[s.category] || '#cbd5e1' }}
                    >
                      {s.name[0]}
                    </div>
                    <div>
                      <div className="font-medium text-sm text-slate-900 dark:text-slate-100">{s.name}</div>
                      <div className="text-xs text-slate-500">
                        {label} · in {days} day{days !== 1 ? 's' : ''}
                      </div>
                    </div>
                  </div>
                  <div className="font-semibold text-sm tabular-nums">{fmt(s.price, s.currency || currency)}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card p-6">
          <h3 className="font-semibold text-slate-900 dark:text-slate-100 mb-1">By category</h3>
          <p className="text-xs text-slate-500 mb-4">Monthly breakdown</p>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={pieData} dataKey="value" innerRadius={50} outerRadius={80} paddingAngle={2}>
                {pieData.map((d, i) => (
                  <Cell key={i} fill={CATEGORY_COLORS[d.name] || '#cbd5e1'} />
                ))}
              </Pie>
              <Tooltip
                formatter={(v: number) => fmt(v, currency)}
                contentStyle={{
                  borderRadius: 8,
                  border: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0',
                  background: isDark ? '#0f172a' : '#fff',
                  fontSize: 12,
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  accent,
  warn,
}: {
  label: string;
  value: string;
  sub: string;
  accent?: boolean;
  warn?: boolean;
}) {
  return (
    <div
      className={`card p-5 ${
        accent ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100' : ''
      }`}
    >
      <div className={`text-xs font-medium ${accent ? 'text-slate-400 dark:text-slate-500' : 'text-slate-500'}`}>{label}</div>
      <div className={`display text-3xl font-medium mt-2 tabular-nums ${warn ? 'text-amber-600' : ''}`}>{value}</div>
      <div className={`text-xs mt-1 ${accent ? 'text-slate-400 dark:text-slate-500' : 'text-slate-500'}`}>{sub}</div>
    </div>
  );
}
