'use client';

import { useState } from 'react';
import { AlertTriangle, TrendingUp, Calendar, Sparkles, Lock, Zap, Wallet } from 'lucide-react';
import { Subscription, toMonthly, fmt, daysSince } from '@/lib/utils';
import { buildAlerts, type AlertKind } from '@/lib/alerts';
import { useLiveProfile, useLiveSubs } from '@/lib/store';
import Paywall from './Paywall';

const ICONS: Record<AlertKind, typeof AlertTriangle> = {
  unused: TrendingUp,
  'renewing-soon': Calendar,
  duplicate: AlertTriangle,
  'over-budget': Wallet,
};

const COLORS: Record<AlertKind, 'amber' | 'red' | 'blue' | 'violet'> = {
  unused: 'red',
  'renewing-soon': 'blue',
  duplicate: 'amber',
  'over-budget': 'violet',
};

export default function AlertsClient({
  subs: initialSubs,
  isPro,
  isDemo,
  budget,
  currency,
}: {
  subs: Subscription[];
  isPro: boolean;
  isDemo: boolean;
  budget: number | null;
  currency: string;
}) {
  const [showPaywall, setShowPaywall] = useState(false);
  const [subs] = useLiveSubs(initialSubs, isDemo);
  const [profile] = useLiveProfile(
    { email: '', is_pro: isPro, display_name: '', monthly_budget: budget, currency },
    isDemo
  );
  const unlocked = isPro || isDemo;
  const alerts = buildAlerts(subs, profile.monthly_budget);
  const unused = subs.filter((s) => s.last_used_date && daysSince(s.last_used_date) > 30);
  const aiSuggestions = unused.slice(0, 3);

  return (
    <div className="space-y-4">
      {alerts.length === 0 && (
        <div className="card p-12 text-center">
          <p className="text-slate-500">No alerts right now. Everything looks healthy.</p>
        </div>
      )}

      {alerts.map((alert) => (
        <AlertCard key={alert.id} icon={ICONS[alert.kind]} color={COLORS[alert.kind]} title={alert.title}>
          {alert.message}
        </AlertCard>
      ))}

      <div className="card p-6 relative overflow-hidden">
        <div className="flex items-center gap-2 mb-1">
          <Sparkles size={16} className="text-amber-600" />
          <h3 className="font-semibold text-slate-900 dark:text-slate-100">Cancellation suggestions</h3>
          <span className="text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 px-1.5 py-0.5 rounded">
            PRO
          </span>
        </div>
        <p className="text-xs text-slate-500 mb-4">Heuristic based on last-used dates — not a live model</p>
        <div className={!unlocked ? 'blur-sm pointer-events-none' : ''}>
          <div className="space-y-2">
            {aiSuggestions.length === 0 && (
              <div className="text-sm text-slate-500">No suggestions yet — keep tracking your subs.</div>
            )}
            {aiSuggestions.map((s) => (
              <div key={s.id} className="flex items-center justify-between bg-slate-50 dark:bg-slate-800 rounded-lg p-3">
                <div>
                  <div className="font-medium text-sm">Cancel {s.name}</div>
                  <div className="text-xs text-slate-500">
                    Save {fmt(toMonthly(s) * 12, s.currency || currency)}/year · unused {daysSince(s.last_used_date)} days
                  </div>
                </div>
                <Zap size={16} className="text-amber-500" />
              </div>
            ))}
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

function AlertCard({
  icon: Icon,
  color,
  title,
  children,
}: {
  icon: typeof AlertTriangle;
  color: 'amber' | 'red' | 'blue' | 'violet';
  title: string;
  children: React.ReactNode;
}) {
  const colors = {
    amber: 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-100',
    red: 'bg-red-50 border-red-200 text-red-900 dark:bg-red-950/40 dark:border-red-900 dark:text-red-100',
    blue: 'bg-blue-50 border-blue-200 text-blue-900 dark:bg-blue-950/40 dark:border-blue-900 dark:text-blue-100',
    violet: 'bg-violet-50 border-violet-200 text-violet-900 dark:bg-violet-950/40 dark:border-violet-900 dark:text-violet-100',
  };
  const iconColors = {
    amber: 'text-amber-600',
    red: 'text-red-600',
    blue: 'text-blue-600',
    violet: 'text-violet-600',
  };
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
