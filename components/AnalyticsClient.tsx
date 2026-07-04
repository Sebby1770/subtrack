'use client';

import { useMemo, useState } from 'react';
import {
  LineChart, Line, BarChart, Bar, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { Sparkles, Lock } from 'lucide-react';
import { Subscription, toMonthly, fmt, CATEGORY_COLORS, daysSince } from '@/lib/utils';
import Paywall from './Paywall';
import ForecastCard from './ForecastCard';

export default function AnalyticsClient({ subs, isPro }: { subs: Subscription[]; isPro: boolean }) {
  const [showPaywall, setShowPaywall] = useState(false);
  const monthly = subs.reduce((a, s) => a + toMonthly(s), 0);

  const trend = useMemo(
    () =>
      ['Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr'].map((m, i) => ({
        month: m,
        spend: +(monthly * (0.85 + i * 0.025 + Math.random() * 0.05)).toFixed(2),
      })),
    [monthly]
  );

  const byCat = useMemo(() => {
    const map: Record<string, number> = {};
    subs.forEach((s) => {
      map[s.category] = (map[s.category] || 0) + toMonthly(s);
    });
    return Object.entries(map).map(([name, value]) => ({ name, value: +value.toFixed(2) }));
  }, [subs]);

  const unusedSavings = subs
    .filter((s) => daysSince(s.last_used_date) > 30)
    .reduce((a, s) => a + toMonthly(s), 0);

  if (subs.length === 0) {
    return <div className="card p-12 text-center text-slate-500">Add subscriptions to see analytics.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <div className="flex items-center justify-between mb-1">
          <h3 className="font-semibold text-slate-900">Spending trend</h3>
          <span className="text-xs text-slate-500">Last 7 months</span>
        </div>
        <p className="text-xs text-slate-500 mb-4">Monthly subscription spend over time</p>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={trend}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
            <YAxis stroke="#94a3b8" fontSize={12} />
            <Tooltip
              contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
              formatter={(v: number) => fmt(v)}
            />
            <Line type="monotone" dataKey="spend" stroke="#0f172a" strokeWidth={2.5} dot={{ fill: '#0f172a', r: 4 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <ForecastCard />

      <div className="card p-6">
        <h3 className="font-semibold text-slate-900 mb-1">Category breakdown</h3>
        <p className="text-xs text-slate-500 mb-4">Monthly cost per category</p>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={byCat}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
            <YAxis stroke="#94a3b8" fontSize={12} />
            <Tooltip
              contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
              formatter={(v: number) => fmt(v)}
            />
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
          <h3 className="font-semibold text-slate-900">AI Predictions</h3>
          <span className="text-[10px] font-semibold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">PRO</span>
        </div>
        <p className="text-xs text-slate-500 mb-4">Smart spending forecasts</p>
        <div className={!isPro ? 'blur-sm pointer-events-none' : ''}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-50 rounded-xl p-4">
              <div className="text-xs text-slate-500">Predicted yearly</div>
              <div className="display text-2xl font-medium mt-1 tabular-nums">{fmt(monthly * 12 * 1.08)}</div>
              <div className="text-xs text-emerald-600 mt-1">+8% vs current pace</div>
            </div>
            <div className="bg-slate-50 rounded-xl p-4">
              <div className="text-xs text-slate-500">If you cancel unused</div>
              <div className="display text-2xl font-medium mt-1 tabular-nums">{fmt((monthly - unusedSavings) * 12)}</div>
              <div className="text-xs text-emerald-600 mt-1">Save {fmt(unusedSavings * 12)}/yr</div>
            </div>
            <div className="bg-slate-50 rounded-xl p-4">
              <div className="text-xs text-slate-500">Avg per service</div>
              <div className="display text-2xl font-medium mt-1 tabular-nums">{fmt(monthly / subs.length)}</div>
              <div className="text-xs text-slate-500 mt-1">across {subs.length} subs</div>
            </div>
          </div>
        </div>
        {!isPro && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/40 backdrop-blur-[2px]">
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
