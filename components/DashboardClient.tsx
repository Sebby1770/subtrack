'use client';

import { useMemo } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { Calendar } from 'lucide-react';
import { Subscription, toMonthly, fmt, CATEGORY_COLORS, daysBetween, daysSince } from '@/lib/utils';
import AnimatedContent from '@/components/AnimatedContent';
import LiveRenewals from '@/components/LiveRenewals';

export default function DashboardClient({ subs }: { subs: Subscription[] }) {
  const monthlyTotal = subs.reduce((a, s) => a + toMonthly(s), 0);
  const yearlyTotal = monthlyTotal * 12;

  const duplicates = useMemo(() => {
    const byCat: Record<string, Subscription[]> = {};
    subs.forEach((s) => {
      (byCat[s.category] ||= []).push(s);
    });
    return Object.values(byCat).filter((arr) => arr.length > 1);
  }, [subs]);

  const unused = subs.filter((s) => daysSince(s.last_used_date) > 30);
  const wastedMonthly = unused.reduce((a, s) => a + toMonthly(s), 0);

  const upcoming = [...subs]
    .filter((s) => s.next_charge_date)
    .sort((a, b) => daysBetween(a.next_charge_date) - daysBetween(b.next_charge_date))
    .slice(0, 5);

  const pieData = useMemo(() => {
    const map: Record<string, number> = {};
    subs.forEach((s) => {
      map[s.category] = (map[s.category] || 0) + toMonthly(s);
    });
    return Object.entries(map).map(([name, value]) => ({ name, value: +value.toFixed(2) }));
  }, [subs]);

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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <AnimatedContent distance={40} duration={0.6} delay={0}>
          <StatCard label="Monthly spend" value={fmt(monthlyTotal)} sub="across all subs" accent />
        </AnimatedContent>
        <AnimatedContent distance={40} duration={0.6} delay={0.08}>
          <StatCard label="Yearly projection" value={fmt(yearlyTotal)} sub={`${subs.length} subscriptions`} />
        </AnimatedContent>
        <AnimatedContent distance={40} duration={0.6} delay={0.16}>
          <StatCard label="Potential savings" value={fmt(wastedMonthly)} sub={`${unused.length} unused`} warn={unused.length > 0} />
        </AnimatedContent>
        <AnimatedContent distance={40} duration={0.6} delay={0.24}>
          <StatCard label="Duplicates found" value={String(duplicates.length)} sub="overlapping services" warn={duplicates.length > 0} />
        </AnimatedContent>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <AnimatedContent distance={50} duration={0.7} delay={0.1} className="card p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-semibold text-slate-900">Upcoming charges</h3>
              <p className="text-xs text-slate-500 mt-0.5">Next 30 days</p>
            </div>
            <Calendar size={18} className="text-slate-400" />
          </div>
          <div className="space-y-1">
            {upcoming.length === 0 && (
              <p className="text-sm text-slate-500 py-4">No upcoming charges scheduled.</p>
            )}
            {upcoming.map((s) => {
              const days = daysBetween(s.next_charge_date);
              return (
                <div key={s.id} className="flex items-center justify-between py-3 border-b border-slate-100 last:border-0">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-semibold text-white"
                      style={{ background: CATEGORY_COLORS[s.category] || '#cbd5e1' }}
                    >
                      {s.name[0]}
                    </div>
                    <div>
                      <div className="font-medium text-sm text-slate-900">{s.name}</div>
                      <div className="text-xs text-slate-500">
                        in {days} day{days !== 1 ? 's' : ''} · {s.category}
                      </div>
                    </div>
                  </div>
                  <div className="font-semibold text-sm tabular-nums">{fmt(s.price)}</div>
                </div>
              );
            })}
          </div>
        </AnimatedContent>

        <AnimatedContent distance={50} duration={0.7} delay={0.18} className="card p-6">
          <h3 className="font-semibold text-slate-900 mb-1">By category</h3>
          <p className="text-xs text-slate-500 mb-4">Monthly breakdown</p>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={pieData} dataKey="value" innerRadius={50} outerRadius={80} paddingAngle={2}>
                {pieData.map((d, i) => (
                  <Cell key={i} fill={CATEGORY_COLORS[d.name] || '#cbd5e1'} />
                ))}
              </Pie>
              <Tooltip
                formatter={(v: number) => fmt(v)}
                contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
              />
            </PieChart>
          </ResponsiveContainer>
        </AnimatedContent>
      </div>

      <AnimatedContent distance={50} duration={0.7} delay={0.26}>
        <LiveRenewals />
      </AnimatedContent>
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
    <div className={`card p-5 ${accent ? 'bg-slate-900 text-white border-slate-900' : ''}`}>
      <div className={`text-xs font-medium ${accent ? 'text-slate-400' : 'text-slate-500'}`}>{label}</div>
      <div className={`display text-3xl font-medium mt-2 tabular-nums ${warn ? 'text-amber-600' : ''}`}>{value}</div>
      <div className={`text-xs mt-1 ${accent ? 'text-slate-400' : 'text-slate-500'}`}>{sub}</div>
    </div>
  );
}
