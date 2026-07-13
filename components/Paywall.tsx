'use client';

import { useEffect, useState } from 'react';
import { X, Sparkles, Check } from 'lucide-react';

const FEATURES = [
  'AI yearly spending predictions',
  'Smart cancellation suggestions',
  'Unlimited subscriptions',
  'Email & push notifications',
  'Export to CSV',
  'Priority support',
];

export default function Paywall({ onClose }: { onClose: () => void }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const subscribe = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/stripe/checkout', { method: 'POST' });
      const { url, error } = await res.json();
      if (error || !url) {
        setError(error ?? 'Could not start checkout. Please try again.');
        setLoading(false);
        return;
      }
      window.location.href = url;
    } catch {
      setError('Network error. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm px-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="bg-slate-900 text-white p-7 relative">
          <button onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-white">
            <X size={20} />
          </button>
          <Sparkles size={22} className="text-amber-400 mb-3" />
          <h2 className="display text-3xl font-medium">SubTrack Pro</h2>
          <p className="text-slate-400 text-sm mt-1">Unlock AI-powered insights</p>
          <div className="mt-5 flex items-baseline gap-1">
            <span className="display text-5xl font-medium">$5</span>
            <span className="text-slate-400">/month</span>
          </div>
        </div>
        <div className="p-7">
          <div className="flex items-start gap-2.5 text-sm text-slate-600 bg-amber-50 border border-amber-100 rounded-lg p-3 mb-5">
            <Sparkles size={15} className="text-amber-500 mt-0.5 shrink-0" />
            <span>Pays for itself — cancel one forgotten subscription and you&apos;re already ahead.</span>
          </div>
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
          {error && (
            <div className="text-xs p-2.5 rounded-lg bg-red-50 text-red-700 border border-red-100 mb-3">{error}</div>
          )}
          <button onClick={subscribe} disabled={loading} className="w-full btn-primary justify-center py-3">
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
