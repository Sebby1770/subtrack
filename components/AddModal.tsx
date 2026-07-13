'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { autoCategorize } from '@/lib/utils';

// Common services with a typical price, so most subscriptions are one tap away.
const PRESETS: { name: string; price: string }[] = [
  { name: 'Netflix', price: '15.49' },
  { name: 'Spotify', price: '11.99' },
  { name: 'Disney+', price: '13.99' },
  { name: 'Amazon Prime', price: '14.99' },
  { name: 'YouTube Premium', price: '13.99' },
  { name: 'ChatGPT Plus', price: '20.00' },
  { name: 'Adobe CC', price: '59.99' },
  { name: 'iCloud+', price: '2.99' },
];

export default function AddModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [cycle, setCycle] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Close on Escape.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const applyPreset = (p: { name: string; price: string }) => {
    setName(p.name);
    setPrice(p.price);
    setCycle('monthly');
    setError('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !price) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, price, cycle }),
      });
      if (res.ok) {
        router.refresh();
        onClose();
        return;
      }
      const data = await res.json().catch(() => null);
      setError(data?.error ?? 'Could not add subscription. Please try again.');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm px-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-7">
        <div className="flex items-center justify-between mb-6">
          <h2 className="display text-2xl font-medium">Add subscription</h2>
          <button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-600">
            <X size={20} />
          </button>
        </div>

        <div className="mb-5">
          <div className="text-xs font-medium text-slate-500 mb-2">Popular — tap to fill</div>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                type="button"
                key={p.name}
                onClick={() => applyPreset(p)}
                className={`text-xs px-2.5 py-1.5 rounded-full border transition ${
                  name === p.name
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'border-slate-200 text-slate-600 hover:border-slate-400'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="text-sm font-medium text-slate-700 block mb-1.5">Service name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Spotify"
              required
              autoFocus
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-slate-400"
            />
            {name && (
              <div className="text-xs text-slate-500 mt-1">
                Auto-categorized as <strong>{autoCategorize(name)}</strong>
              </div>
            )}
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 block mb-1.5">Price (USD)</label>
            <input
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              type="number"
              step="0.01"
              min="0"
              required
              placeholder="9.99"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-slate-400"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 block mb-1.5">Billing cycle</label>
            <div className="grid grid-cols-3 gap-2">
              {(['weekly', 'monthly', 'yearly'] as const).map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setCycle(c)}
                  className={`py-2.5 rounded-lg text-sm font-medium capitalize transition ${
                    cycle === c ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          {error && (
            <div className="text-xs p-2.5 rounded-lg bg-red-50 text-red-700 border border-red-100">{error}</div>
          )}
          <button type="submit" disabled={loading} className="w-full btn-primary justify-center mt-2">
            {loading ? 'Adding...' : 'Add subscription'}
          </button>
        </form>
      </div>
    </div>
  );
}
