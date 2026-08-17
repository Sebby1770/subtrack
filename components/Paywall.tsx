'use client';

import { useState } from 'react';
import { X, Sparkles, Check } from 'lucide-react';

const FEATURES = [
  'Heuristic yearly spending forecasts',
  'Cancellation suggestions from unused subs',
  'Unlimited subscriptions',
  'Email & push notifications',
  'Export to CSV',
  'Priority support',
];

export default function Paywall({ onClose }: { onClose: () => void }) {
  const [loading, setLoading] = useState(false);

  const subscribe = async () => {
    setLoading(true);
    const res = await fetch('/api/stripe/checkout', { method: 'POST' });
    const { url, error } = await res.json();
    if (error) {
      alert(error);
      setLoading(false);
      return;
    }
    window.location.href = url;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm px-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-transparent dark:border-slate-800"
      >
        <div className="bg-slate-900 text-white p-7 relative">
          <button onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-white">
            <X size={20} />
          </button>
          <Sparkles size={22} className="text-amber-400 mb-3" />
          <h2 className="display text-3xl font-medium">SubTrack Pro</h2>
          <p className="text-slate-400 text-sm mt-1">Unlock heuristic insights</p>
          <div className="mt-5 flex items-baseline gap-1">
            <span className="display text-5xl font-medium">$5</span>
            <span className="text-slate-400">/month</span>
          </div>
        </div>
        <div className="p-7">
          <ul className="space-y-3 mb-6">
            {FEATURES.map((f) => (
              <li key={f} className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                <div className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center flex-shrink-0">
                  <Check size={12} className="text-emerald-600" />
                </div>
                {f}
              </li>
            ))}
          </ul>
          <button onClick={subscribe} disabled={loading} className="w-full btn-primary justify-center py-3">
            {loading ? 'Loading...' : 'Subscribe — $5/month'}
          </button>
          <p className="text-xs text-center text-slate-400 mt-3">Secured by Stripe · Cancel anytime</p>
        </div>
      </div>
    </div>
  );
}
