'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, X } from 'lucide-react';
import { CATEGORIES, Cycle, SubStatus, Subscription, autoCategorize, todayISO } from '@/lib/utils';
import { createSubscription, updateSubscription } from '@/lib/store';

const CYCLES: Cycle[] = ['weekly', 'monthly', 'yearly'];
const STATUSES: SubStatus[] = ['active', 'paused', 'cancelled'];

export default function AddModal({
  onClose,
  initial,
  isDemo,
  defaultCurrency = 'USD',
}: {
  onClose: () => void;
  initial?: Subscription | null;
  isDemo: boolean;
  defaultCurrency?: string;
}) {
  const router = useRouter();
  const editing = Boolean(initial);
  const [name, setName] = useState(initial?.name ?? '');
  const [price, setPrice] = useState(initial ? String(initial.price) : '');
  const [cycle, setCycle] = useState<Cycle>(initial?.cycle ?? 'monthly');
  const [category, setCategory] = useState(initial?.category ?? '');
  const [categoryTouched, setCategoryTouched] = useState(Boolean(initial?.category));
  const [nextCharge, setNextCharge] = useState(initial?.next_charge_date ?? '');
  const [lastUsed, setLastUsed] = useState(initial?.last_used_date ?? '');
  const [status, setStatus] = useState<SubStatus>(initial?.status ?? 'active');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [url, setUrl] = useState(initial?.url ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const suggested = autoCategorize(name);
  const resolvedCategory = categoryTouched ? category || suggested : suggested;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !price) return;
    setLoading(true);
    setError('');
    try {
      const payload = {
        name,
        price: parseFloat(price),
        cycle,
        category: resolvedCategory,
        next_charge_date: nextCharge || null,
        last_used_date: lastUsed || null,
        notes: notes || null,
        url: url || null,
        status,
        currency: initial?.currency || defaultCurrency,
      };
      if (editing && initial) {
        await updateSubscription(initial.id, payload, isDemo);
      } else {
        await createSubscription(payload, isDemo);
      }
      router.refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const markUsed = async () => {
    if (!initial) {
      setLastUsed(todayISO());
      return;
    }
    setLoading(true);
    try {
      await updateSubscription(initial.id, { mark_used: true }, isDemo);
      setLastUsed(todayISO());
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not mark as used');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm px-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg p-7 max-h-[90vh] overflow-y-auto border border-transparent dark:border-slate-800"
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="display text-2xl font-medium">{editing ? 'Edit subscription' : 'Add subscription'}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 block mb-1.5">Service name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Spotify"
              required
              className="input"
            />
            {name && (
              <div className="text-xs text-slate-500 mt-1">
                Auto-categorized as <strong>{suggested}</strong> (heuristic)
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300 block mb-1.5">Price</label>
              <input
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                type="number"
                step="0.01"
                required
                placeholder="9.99"
                className="input"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300 block mb-1.5">Category</label>
              <select
                value={resolvedCategory}
                onChange={(e) => {
                  setCategoryTouched(true);
                  setCategory(e.target.value);
                }}
                className="input"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 block mb-1.5">Billing cycle</label>
            <div className="grid grid-cols-3 gap-2">
              {CYCLES.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setCycle(c)}
                  className={`py-2.5 rounded-lg text-sm font-medium capitalize transition ${
                    cycle === c
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 block mb-1.5">Status</label>
            <div className="grid grid-cols-3 gap-2">
              {STATUSES.map((s) => (
                <button
                  type="button"
                  key={s}
                  onClick={() => setStatus(s)}
                  className={`py-2.5 rounded-lg text-sm font-medium capitalize transition ${
                    status === s
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300 block mb-1.5">Next charge</label>
              <input type="date" value={nextCharge} onChange={(e) => setNextCharge(e.target.value)} className="input" />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300 block mb-1.5">Last used</label>
              <input type="date" value={lastUsed} onChange={(e) => setLastUsed(e.target.value)} className="input" />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 block mb-1.5">Manage / cancel URL</label>
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              type="url"
              placeholder="https://"
              className="input"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 block mb-1.5">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Family plan, shared with roommate…"
              className="input resize-none"
            />
          </div>
          {error && <div className="text-xs p-2.5 rounded-lg bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200">{error}</div>}
          <div className="flex flex-col sm:flex-row gap-2 mt-2">
            <button type="button" onClick={markUsed} className="btn-secondary justify-center flex-1" disabled={loading}>
              <Check size={15} /> Mark as used today
            </button>
            <button type="submit" disabled={loading} className="btn-primary justify-center flex-1">
              {loading ? 'Saving...' : editing ? 'Save changes' : 'Add subscription'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
