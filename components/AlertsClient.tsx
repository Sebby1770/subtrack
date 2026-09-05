'use client';

import { useState } from 'react';
import { AlertTriangle, TrendingUp, Calendar, ListChecks, Lock, Zap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { duplicateNames } from '@/lib/forecast';
import { Subscription, toMonthly, fmt, daysSince, daysBetween, isActiveSub } from '@/lib/utils';
import Paywall from './Paywall';

export default function AlertsClient({ subs, isPro }: { subs: Subscription[]; isPro: boolean }) {
  const [showPaywall, setShowPaywall] = useState(false);

  const duplicates = duplicateNames(subs.filter(isActiveSub));

  const unused = subs.filter((s) => isActiveSub(s) && daysSince(s.last_used_date) > 30);
  const upcoming = subs.filter((s) => {
    if (!isActiveSub(s)) return false;
    const d = daysBetween(s.next_charge_date);
    return d >= 0 && d <= 7;
  });
  const savingsReview = [...unused]
    .sort((a, b) => toMonthly(b) - toMonthly(a) || a.name.localeCompare(b.name))
    .slice(0, 3);

  const hasAlerts = duplicates.length > 0 || unused.length > 0 || upcoming.length > 0;

  return (
    <div className="space-y-4">
      {!hasAlerts && (
        <div className="card p-12 text-center">
          <p className="text-slate-500">No alerts right now. Everything looks healthy.</p>
        </div>
      )}

      {duplicates.map((group) => (
        <AlertCard key={`dup-${group[0].name.toLowerCase()}`} icon={AlertTriangle} color="amber" title="Potential duplicate subscription">
          These active entries share the same name: {group.map((s) => s.name).join(', ')}. Their combined cost is{' '}
          {fmt(group.reduce((sum, subscription) => sum + toMonthly(subscription), 0))}/mo; compare plans or seats before removing one.
        </AlertCard>
      ))}

      {unused.map((s) => (
        <AlertCard key={`un${s.id}`} icon={TrendingUp} color="red" title={`${s.name} appears unused`}>
          Last activity {daysSince(s.last_used_date)} days ago. You&apos;re paying {fmt(toMonthly(s))}/mo for this.
        </AlertCard>
      ))}

      {upcoming.map((s) => {
        const d = daysBetween(s.next_charge_date);
        return (
          <AlertCard key={`up${s.id}`} icon={Calendar} color="blue" title={`${s.name} renews soon`}>
            {fmt(s.price)} will be charged in {d} day{d !== 1 ? 's' : ''}.
          </AlertCard>
        );
      })}

      <div className="card p-6 relative overflow-hidden">
        <div className="flex items-center gap-2 mb-1">
          <ListChecks size={16} className="text-amber-600" />
          <h3 className="font-semibold text-slate-900">Savings review</h3>
          <span className="text-[10px] font-semibold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">PRO</span>
        </div>
        <p className="text-xs text-slate-500 mb-4">Ranked by recorded inactivity and monthly cost</p>
        <div className={!isPro ? 'blur-sm pointer-events-none' : ''}>
          <div className="space-y-2">
            {savingsReview.length === 0 && (
              <div className="text-sm text-slate-500">No inactive subscriptions to review yet.</div>
            )}
            {savingsReview.map((s) => (
              <div key={s.id} className="flex items-center justify-between bg-slate-50 rounded-lg p-3">
                <div>
                  <div className="font-medium text-sm">Review {s.name}</div>
                  <div className="text-xs text-slate-500">
                    {daysSince(s.last_used_date)} days since recorded use · up to {fmt(toMonthly(s) * 12)}/year
                  </div>
                </div>
                <Zap size={16} className="text-amber-500" />
              </div>
            ))}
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

function AlertCard({
  icon: Icon,
  color,
  title,
  children,
}: {
  icon: LucideIcon;
  color: 'amber' | 'red' | 'blue';
  title: string;
  children: React.ReactNode;
}) {
  const colors = {
    amber: 'bg-amber-50 border-amber-200 text-amber-900',
    red: 'bg-red-50 border-red-200 text-red-900',
    blue: 'bg-blue-50 border-blue-200 text-blue-900',
  };
  const iconColors = { amber: 'text-amber-600', red: 'text-red-600', blue: 'text-blue-600' };
  return (
    <div className={`card p-5 border ${colors[color]}`}>
      <div className="flex gap-3">
        <Icon size={18} className={`${iconColors[color]} mt-0.5 flex-shrink-0`} />
        <div>
          <div className="font-semibold text-sm">{title}</div>
          <div className="text-sm mt-1 opacity-90">{children}</div>
        </div>
      </div>
    </div>
  );
}
