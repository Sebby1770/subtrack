'use client';

import { useState } from 'react';
import {
  LineChart, Line, BarChart, Bar, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { CalendarRange, Lock } from 'lucide-react';
import { cancelUnusedSavings, rollingCashflow, utcTodayISO } from '@/lib/forecast';
import { type Subscription, toMonthly, fmt, CATEGORY_COLORS, isActiveSub } from '@/lib/utils';
import Paywall from './Paywall';

export default function AnalyticsClient({ subs, isPro }: { subs: Subscription[]; isPro: boolean }) {
  const [showPaywall, setShowPaywall] = useState(false);
  const monthly = subs.reduce((a, s) => a + toMonthly(s), 0);
  const forecast = rollingCashflow(subs, utcTodayISO(), 12);
  const trend = forecast.map(({ year, month, amount }) => ({
    month: new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-US', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    }),
    spend: +amount.toFixed(2),
  }));
  const scheduledYear = forecast.reduce((sum, item) => sum + item.amount, 0);
  const scheduledCharges = forecast.reduce((sum, item) => sum + item.chargeCount, 0);
  const activeCount = subs.filter(isActiveSub).length;

  const byCat = (() => {
    const map: Record<string, number> = {};
    subs.forEach((s) => {
      map[s.category] = (map[s.category] || 0) + toMonthly(s);
    });
    return Object.entries(map)
      .filter(([, value]) => value > 0)
      .map(([name, value]) => ({ name, value: +value.toFixed(2) }));
  })();

  const unusedSavings = cancelUnusedSavings(subs);

  if (subs.length === 0) {
    return <div className="card p-12 text-center text-slate-500">Add subscriptions to see analytics.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <div className="flex items-center justify-between mb-1">
          <h3 className="font-semibold text-slate-900">Upcoming renewal cashflow</h3>
          <span className="text-xs text-slate-500">Next 12 months</span>
        </div>
        <p className="text-xs text-slate-500 mb-4">Scheduled charges from renewal dates; the current month starts today</p>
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
          <CalendarRange size={16} className="text-amber-600" />
          <h3 className="font-semibold text-slate-900">Planning scenarios</h3>
          <span className="text-[10px] font-semibold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">PRO</span>
        </div>
        <p className="text-xs text-slate-500 mb-4">Deterministic estimates from your prices, cycles, dates, and recorded usage</p>
        <div className={!isPro ? 'blur-sm pointer-events-none' : ''}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-50 rounded-xl p-4">
              <div className="text-xs text-slate-500">Scheduled next 12 months</div>
              <div className="display text-2xl font-medium mt-1 tabular-nums">{fmt(scheduledYear)}</div>
              <div className="text-xs text-slate-500 mt-1">{scheduledCharges} renewal{scheduledCharges === 1 ? '' : 's'} dated</div>
            </div>
            <div className="bg-slate-50 rounded-xl p-4">
              <div className="text-xs text-slate-500">Run rate after unused</div>
              <div className="display text-2xl font-medium mt-1 tabular-nums">{fmt(Math.max(0, monthly - unusedSavings) * 12)}</div>
              <div className="text-xs text-emerald-600 mt-1">Save {fmt(unusedSavings * 12)}/yr</div>
            </div>
            <div className="bg-slate-50 rounded-xl p-4">
              <div className="text-xs text-slate-500">Avg active service</div>
              <div className="display text-2xl font-medium mt-1 tabular-nums">{fmt(activeCount ? monthly / activeCount : 0)}</div>
              <div className="text-xs text-slate-500 mt-1">across {activeCount} active</div>
            </div>
          </div>
        </div>
        {!isPro && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/40 backdrop-blur-[2px]">
            <button type="button" onClick={() => setShowPaywall(true)} className="btn-primary">
              <Lock size={14} /> Unlock with Pro
            </button>
          </div>
        )}
      </div>

      {showPaywall && <Paywall onClose={() => setShowPaywall(false)} />}
    </div>
  );
}
