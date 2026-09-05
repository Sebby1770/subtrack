'use client';

import { useEffect, useId, useState } from 'react';
import { X, CalendarRange, Check } from 'lucide-react';

const FEATURES = [
  '12-month renewal cashflow planning',
  'Ranked inactivity-based savings review',
  'Annual run-rate comparisons',
  'Exact renewal and usage-driven scenarios',
  'Self-service billing in Stripe Customer Portal',
];

export default function Paywall({ onClose }: { onClose: () => void }) {
  const titleId = useId();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const subscribe = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/stripe/checkout', { method: 'POST' });
      const body = await response.json().catch(() => null) as { url?: string; error?: string } | null;
      if (!response.ok || !body?.url) {
        setError(body?.error ?? 'Could not start checkout. Please try again.');
        return;
      }
      window.location.assign(body.url);
    } catch {
      setError('Could not reach RecurCue. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm px-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="bg-slate-900 text-white p-7 relative">
          <button type="button" onClick={onClose} aria-label="Close upgrade dialog" className="absolute top-4 right-4 text-slate-400 hover:text-white">
            <X size={20} />
          </button>
          <CalendarRange size={22} className="text-amber-400 mb-3" />
          <h2 id={titleId} className="display text-3xl font-medium">RecurCue Pro</h2>
          <p className="text-slate-400 text-sm mt-1">Unlock planning and savings insights</p>
          <div className="mt-5 flex items-baseline gap-1">
            <span className="display text-5xl font-medium">$5</span>
            <span className="text-slate-400">/month</span>
          </div>
        </div>
        <div className="p-7">
          <ul className="space-y-3 mb-6">
            {FEATURES.map((f) => (
              <li key={f} className="flex items-center gap-2.5 text-sm text-slate-700">
                <div className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                  <Check size={12} className="text-emerald-600" />
                </div>
                {f}
              </li>
            ))}
          </ul>
          {error && <div role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
          <button type="button" onClick={subscribe} disabled={loading} className="w-full btn-primary justify-center py-3">
            {loading ? 'Loading...' : 'Subscribe — $5/month'}
          </button>
          <p className="text-xs text-center text-slate-400 mt-3">
            Secured by Stripe · Cancel anytime
          </p>
        </div>
      </div>
    </div>
  );
}
