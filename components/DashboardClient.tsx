'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { Calendar } from 'lucide-react';
import { Subscription, toMonthly, fmt, CATEGORY_COLORS, daysBetween, daysSince, isActiveSub } from '@/lib/utils';
import { arr, cancelUnusedSavings, collisionDays, duplicateNames, herfindahl, largestCategory, mrr, nextBigCharge, pausedMrr, quietestMonth, upcomingCharges, upcomingTotal, weeklyBurn } from '@/lib/forecast';

export default function DashboardClient({ subs }: { subs: Subscription[] }) {
  const monthlyTotal = mrr(subs);
  const yearlyTotal = arr(subs);
  const pausedCount = subs.filter((s) => s.status === 'paused').length;

  const dupeGroups = useMemo(() => duplicateNames(subs), [subs]);
  const unused = subs.filter((s) => isActiveSub(s) && daysSince(s.last_used_date) > 30);
  const wastedMonthly = cancelUnusedSavings(subs);
  const dupeSubCount = dupeGroups.reduce((n, g) => n + g.length, 0);

  const upcoming = upcomingCharges(subs, 30).slice(0, 5);
  const hhi = herfindahl(subs);
  const largest = largestCategory(subs);
  const big = nextBigCharge(subs);
  const burn = weeklyBurn(subs);
  const collisions = collisionDays(subs);
  const upcomingSum = upcomingTotal(subs);
  const quiet = quietestMonth(subs, new Date().getUTCFullYear());
  const pausedLift = pausedMrr(subs);

  const pieData = useMemo(() => {
    const map: Record<string, number> = {};
    subs.forEach((s) => {
      map[s.category] = (map[s.category] || 0) + toMonthly(s);
    });
    return Object.entries(map)
      .filter(([, value]) => value > 0)
      .map(([name, value]) => ({ name, value: +value.toFixed(2) }));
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
        <StatCard label="Monthly spend" value={fmt(monthlyTotal)} sub="MRR · active only" accent />
        <StatCard label="Yearly / ARR" value={fmt(yearlyTotal)} sub={`${subs.length} subscription${subs.length === 1 ? '' : 's'}`} />
        <StatCard
          label="Cancel unused"
          value={fmt(wastedMonthly)}
          sub={`${unused.length} idle 30+ days`}
          warn={unused.length > 0}
        />
        <StatCard
          label="Duplicate names"
          value={String(dupeGroups.length)}
          sub={dupeGroups.length ? `${dupeSubCount} matching` : 'no name collisions'}
          warn={dupeGroups.length > 0}
        />
      </div>

      <div className="text-sm text-slate-500 space-y-1">
        <div>
          HHI {hhi.toFixed(2)}
          {largest
            ? ` · largest category ${largest.name} ${fmt(largest.mrr)} (${Math.round(largest.share * 100)}%)`
            : ''}
        </div>
        {big && (
          <div>
            Next big charge {big.sub.name} {fmt(big.amount)} on {big.date}
          </div>
        )}
        <div>
          Weekly burn {fmt(burn)} · ARR / 52
          {collisions.length
            ? ` · ${collisions.length} collision day${collisions.length === 1 ? '' : 's'} in 30d`
            : ''}
        </div>
        <div>
          Next 30 days {fmt(upcomingSum)}
          {pausedLift > 0 ? ` · resume paused ${fmt(pausedLift)}` : ''}
          {` · quietest month ${quiet.month}/${new Date().getUTCFullYear()} ${fmt(quiet.amount)}`}
        </div>
        <Link href="/what-if" className="hover:text-slate-900 transition">
          Open what-if · stack rank, category rank, cycle mix, collisions, peak and quietest months →
        </Link>
      </div>

      {pausedCount > 0 && (
        <div className="card px-5 py-3 text-sm text-slate-600">
          {pausedCount} paused subscription{pausedCount === 1 ? '' : 's'} excluded from MRR and ARR
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="card p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-semibold text-slate-900">Upcoming charges</h3>
              <p className="text-xs text-slate-500 mt-0.5">Next 30 days</p>
            </div>
            <Link href="/calendar" className="text-slate-400 hover:text-slate-700 transition" title="Open calendar">
              <Calendar size={18} />
            </Link>
          </div>
          <div className="space-y-1">
            {upcoming.length === 0 && (
              <p className="text-sm text-slate-500 py-4">No upcoming charges scheduled.</p>
            )}
            {upcoming.map((c) => {
              const days = daysBetween(c.date);
              return (
                <div key={`${c.sub.id}-${c.date}`} className="flex items-center justify-between py-3 border-b border-slate-100 last:border-0">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-semibold text-white"
                      style={{ background: CATEGORY_COLORS[c.sub.category] || '#cbd5e1' }}
                    >
                      {c.sub.name[0]}
                    </div>
                    <div>
                      <div className="font-medium text-sm text-slate-900">{c.sub.name}</div>
                      <div className="text-xs text-slate-500">
                        in {days} day{days !== 1 ? 's' : ''} · {c.sub.category}
                      </div>
                    </div>
                  </div>
                  <div className="font-semibold text-sm tabular-nums">{fmt(c.amount)}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card p-6">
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
    <div className={`card p-5 ${accent ? 'bg-slate-900 text-white border-slate-900' : ''}`}>
      <div className={`text-xs font-medium ${accent ? 'text-slate-400' : 'text-slate-500'}`}>{label}</div>
      <div className={`display text-3xl font-medium mt-2 tabular-nums ${warn ? 'text-amber-600' : ''}`}>{value}</div>
      <div className={`text-xs mt-1 ${accent ? 'text-slate-400' : 'text-slate-500'}`}>{sub}</div>
    </div>
  );
}
