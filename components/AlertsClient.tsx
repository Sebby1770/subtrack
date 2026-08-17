'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  TrendingUp,
  Calendar,
  Sparkles,
  Lock,
  Zap,
  Wallet,
  Copy,
  CircleDollarSign,
  ExternalLink,
  Pencil,
} from 'lucide-react';
import { Subscription, toMonthly, fmt, daysSince } from '@/lib/utils';
import { annualize } from '@/lib/cashflow';
import { buildAlerts, whatIfCandidates, type AlertKind, type SpendAlert } from '@/lib/alerts';
import { updateSubscription, useLiveProfile, useLiveSubs } from '@/lib/store';
import Paywall from './Paywall';

const ICONS: Record<AlertKind, typeof AlertTriangle> = {
  unused: TrendingUp,
  'renewing-soon': Calendar,
  duplicate: AlertTriangle,
  'over-budget': Wallet,
  'same-service': Copy,
  annualize: CircleDollarSign,
};

const COLORS: Record<AlertKind, 'amber' | 'red' | 'blue' | 'violet' | 'teal' | 'emerald'> = {
  unused: 'red',
  'renewing-soon': 'blue',
  duplicate: 'amber',
  'over-budget': 'violet',
  'same-service': 'teal',
  annualize: 'emerald',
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
  const router = useRouter();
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
  const byId = useMemo(() => Object.fromEntries(subs.map((s) => [s.id, s])), [subs]);

  const act = async (id: string, patch: Parameters<typeof updateSubscription>[1]) => {
    await updateSubscription(id, patch, isDemo);
    router.refresh();
  };

  return (
    <div className="space-y-4">
      {alerts.length === 0 && (
        <div className="card p-12 text-center">
          <p className="text-slate-500">No alerts right now. Everything looks healthy.</p>
        </div>
      )}

      {alerts.map((alert) => (
        <AlertCard
          key={alert.id}
          icon={ICONS[alert.kind]}
          color={COLORS[alert.kind]}
          title={alert.title}
          actions={<AlertActions alert={alert} sub={byId[alert.subscriptionIds[0]]} onUpdate={act} />}
        >
          {alert.message}
        </AlertCard>
      ))}

      <WhatIfPlanner subs={subs} currency={currency} isDemo={isDemo} onRefresh={() => router.refresh()} />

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

function AlertActions({
  alert,
  sub,
  onUpdate,
}: {
  alert: SpendAlert;
  sub?: Subscription;
  onUpdate: (id: string, patch: Parameters<typeof updateSubscription>[1]) => Promise<void>;
}) {
  if (!sub) return null;

  if (alert.kind === 'unused') {
    return (
      <>
        <button type="button" className="btn-secondary !py-1.5 !px-2.5 text-xs" onClick={() => onUpdate(sub.id, { mark_used: true })}>
          Mark used
        </button>
        <button type="button" className="btn-secondary !py-1.5 !px-2.5 text-xs" onClick={() => onUpdate(sub.id, { status: 'paused' })}>
          Pause
        </button>
      </>
    );
  }

  if (alert.kind === 'renewing-soon') {
    if (sub.url) {
      return (
        <a href={sub.url} target="_blank" rel="noopener noreferrer" className="btn-secondary !py-1.5 !px-2.5 text-xs">
          <ExternalLink size={12} /> Open manage page
        </a>
      );
    }
    return (
      <button
        type="button"
        className="btn-secondary !py-1.5 !px-2.5 text-xs"
        onClick={() => window.dispatchEvent(new CustomEvent('subtrack:edit', { detail: sub }))}
      >
        <Pencil size={12} /> Edit
      </button>
    );
  }

  return null;
}

function WhatIfPlanner({
  subs,
  currency,
  isDemo,
  onRefresh,
}: {
  subs: Subscription[];
  currency: string;
  isDemo: boolean;
  onRefresh: () => void;
}) {
  const candidates = whatIfCandidates(subs);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);

  const checked = candidates.filter((c) => selected[c.sub.id]);
  const savings = checked.reduce((a, c) => a + annualize(c.sub), 0);

  const toggle = (id: string) => {
    setSelected((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const pauseSelected = async () => {
    if (checked.length === 0) return;
    setBusy(true);
    try {
      for (const { sub } of checked) {
        await updateSubscription(sub.id, { status: 'paused' }, isDemo);
      }
      setSelected({});
      onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card p-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-1">
        <div>
          <h3 className="font-semibold text-slate-900 dark:text-slate-100">If I cancel…</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Unused and extra same-service subscriptions. Savings use yearly run-rate.
          </p>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-500">Yearly savings</div>
          <div className="display text-2xl font-medium tabular-nums">{fmt(savings, currency)}</div>
        </div>
      </div>

      {candidates.length === 0 ? (
        <p className="text-sm text-slate-500 mt-4">Nothing obvious to pause — no unused or extra same-service subs.</p>
      ) : (
        <div className="mt-4 space-y-2">
          {candidates.map(({ sub, reasons }) => (
            <label
              key={sub.id}
              className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800 rounded-lg p-3 cursor-pointer"
            >
              <input
                type="checkbox"
                className="rounded border-slate-300"
                checked={Boolean(selected[sub.id])}
                onChange={() => toggle(sub.id)}
              />
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm">{sub.name}</div>
                <div className="text-xs text-slate-500">
                  {reasons.map((r) => (r === 'unused' ? 'unused' : 'extra same-service')).join(' · ')}
                </div>
              </div>
              <div className="text-sm font-medium tabular-nums">{fmt(annualize(sub), sub.currency || currency)}/yr</div>
            </label>
          ))}
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <button
          type="button"
          className="btn-primary"
          disabled={checked.length === 0 || busy}
          onClick={pauseSelected}
        >
          Pause selected
        </button>
      </div>
    </div>
  );
}

function AlertCard({
  icon: Icon,
  color,
  title,
  children,
  actions,
}: {
  icon: typeof AlertTriangle;
  color: 'amber' | 'red' | 'blue' | 'violet' | 'teal' | 'emerald';
  title: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const colors = {
    amber: 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-100',
    red: 'bg-red-50 border-red-200 text-red-900 dark:bg-red-950/40 dark:border-red-900 dark:text-red-100',
    blue: 'bg-blue-50 border-blue-200 text-blue-900 dark:bg-blue-950/40 dark:border-blue-900 dark:text-blue-100',
    violet: 'bg-violet-50 border-violet-200 text-violet-900 dark:bg-violet-950/40 dark:border-violet-900 dark:text-violet-100',
    teal: 'bg-teal-50 border-teal-200 text-teal-900 dark:bg-teal-950/40 dark:border-teal-900 dark:text-teal-100',
    emerald:
      'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-100',
  };
  const iconColors = {
    amber: 'text-amber-600',
    red: 'text-red-600',
    blue: 'text-blue-600',
    violet: 'text-violet-600',
    teal: 'text-teal-600',
    emerald: 'text-emerald-600',
  };
  return (
    <div className={`card p-5 border ${colors[color]}`}>
      <div className="flex gap-3">
        <Icon size={18} className={`${iconColors[color]} mt-0.5 flex-shrink-0`} />
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-sm">{title}</div>
          <div className="text-sm mt-1 opacity-90">{children}</div>
          {actions && <div className="flex flex-wrap gap-2 mt-3">{actions}</div>}
        </div>
      </div>
    </div>
  );
}
