'use client';

import { useMemo, useState } from 'react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Sparkles, Lock } from 'lucide-react';
import {
  Subscription,
  toMonthly,
  fmt,
  CATEGORY_COLORS,
  daysSince,
  historicalMonthlySeries,
  projectMonthlySeries,
  isActive,
} from '@/lib/utils';
import { useLiveSubs } from '@/lib/store';
import { useTheme } from './ThemeProvider';
import Paywall from './Paywall';

export default function AnalyticsClient({
  subs: initialSubs,
  isPro,
  isDemo,
  currency,
}: {
  subs: Subscription[];
  isPro: boolean;
  isDemo: boolean;
  currency: string;
}) {
  const [showPaywall, setShowPaywall] = useState(false);
  const [subs] = useLiveSubs(initialSubs, isDemo);
  const { isDark } = useTheme();
  const unlocked = isPro || isDemo;
  const monthly = subs.filter(isActive).reduce((a, s) => a + toMonthly(s), 0);

  const trend = useMemo(() => historicalMonthlySeries(monthly), [monthly]);
  const projection = useMemo(() => projectMonthlySeries(monthly, new Date(), 12), [monthly]);

  const byCat = useMemo(() => {
    const map: Record<string, number> = {};
    subs.filter(isActive).forEach((s) => {
      map[s.category] = (map[s.category] || 0) + toMonthly(s);
    });
    return Object.entries(map).map(([name, value]) => ({ name, value: +value.toFixed(2) }));
  }, [subs]);

  const unusedSavings = subs
    .filter((s) => s.last_used_date && daysSince(s.last_used_date) > 30)
    .reduce((a, s) => a + toMonthly(s), 0);

  const tooltipStyle = {
    borderRadius: 8,
    border: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0',
    background: isDark ? '#0f172a' : '#fff',
    fontSize: 12,
    color: isDark ? '#e2e8f0' : '#0f172a',
  };
  const grid = isDark ? '#1e293b' : '#f1f5f9';
  const axis = isDark ? '#64748b' : '#94a3b8';

  if (subs.length === 0) {
    return <div className="card p-12 text-center text-slate-500">Add subscriptions to see analytics.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <div className="flex items-center justify-between mb-1">
          <h3 className="font-semibold text-slate-900 dark:text-slate-100">Spending trend</h3>
          <span className="text-xs text-slate-500">Last 7 months</span>
        </div>
        <p className="text-xs text-slate-500 mb-4">Deterministic estimate from current monthly spend (heuristic)</p>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={trend}>
            <CartesianGrid strokeDasharray="3 3" stroke={grid} />
            <XAxis dataKey="month" stroke={axis} fontSize={12} />
            <YAxis stroke={axis} fontSize={12} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => fmt(v, currency)} />
            <Line type="monotone" dataKey="spend" stroke={isDark ? '#e2e8f0' : '#0f172a'} strokeWidth={2.5} dot={{ fill: isDark ? '#e2e8f0' : '#0f172a', r: 4 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="card p-6">
        <div className="flex items-center justify-between mb-1">
          <h3 className="font-semibold text-slate-900 dark:text-slate-100">12-month projection</h3>
          <span className="text-xs text-slate-500">From current monthly</span>
        </div>
        <p className="text-xs text-slate-500 mb-4">
          Flat projection of {fmt(monthly, currency)}/mo · {fmt(monthly * 12, currency)}/yr
        </p>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={projection}>
            <CartesianGrid strokeDasharray="3 3" stroke={grid} />
            <XAxis dataKey="month" stroke={axis} fontSize={12} />
            <YAxis stroke={axis} fontSize={12} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => fmt(v, currency)} />
            <Line type="monotone" dataKey="spend" stroke="#0ea5e9" strokeWidth={2.5} dot={{ fill: '#0ea5e9', r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="card p-6">
        <h3 className="font-semibold text-slate-900 dark:text-slate-100 mb-1">Category breakdown</h3>
        <p className="text-xs text-slate-500 mb-4">Monthly cost per category</p>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={byCat}>
            <CartesianGrid strokeDasharray="3 3" stroke={grid} />
            <XAxis dataKey="name" stroke={axis} fontSize={12} />
            <YAxis stroke={axis} fontSize={12} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => fmt(v, currency)} />
            <Bar dataKey="value" radius={[8, 8, 0, 0]}>
              {byCat.map((d, i) => (
                <Cell key={i} fill={CATEGORY_COLORS[d.name] || '#cbd5e1'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="card p-6 relative overflow-hidden">
        <div className="flex items-center gap-2 mb-1">
          <Sparkles size={16} className="text-amber-600" />
          <h3 className="font-semibold text-slate-900 dark:text-slate-100">Spending forecasts</h3>
          <span className="text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 px-1.5 py-0.5 rounded">
            PRO
          </span>
        </div>
        <p className="text-xs text-slate-500 mb-4">Heuristic forecasts from current spend — not a live model</p>
        <div className={!unlocked ? 'blur-sm pointer-events-none' : ''}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500">Projected yearly</div>
              <div className="display text-2xl font-medium mt-1 tabular-nums">{fmt(monthly * 12, currency)}</div>
              <div className="text-xs text-slate-500 mt-1">at today&apos;s monthly pace</div>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500">If you cancel unused</div>
              <div className="display text-2xl font-medium mt-1 tabular-nums">
                {fmt((monthly - unusedSavings) * 12, currency)}
              </div>
              <div className="text-xs text-emerald-600 mt-1">Save {fmt(unusedSavings * 12, currency)}/yr</div>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500">Avg per service</div>
              <div className="display text-2xl font-medium mt-1 tabular-nums">
                {fmt(monthly / Math.max(subs.filter(isActive).length, 1), currency)}
              </div>
              <div className="text-xs text-slate-500 mt-1">across {subs.filter(isActive).length} active subs</div>
            </div>
          </div>
        </div>
        {!unlocked && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/40 dark:bg-slate-950/40 backdrop-blur-[2px]">
            <button onClick={() => setShowPaywall(true)} className="btn-primary">
              <Lock size={14} /> Unlock with Pro
            </button>
          </div>
        )}
      </div>

      {showPaywall && <Paywall onClose={() => setShowPaywall(false)} />}
    </div>
  );
}
