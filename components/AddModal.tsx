'use client';

import { useEffect, useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarClock, Check, X } from 'lucide-react';
import { nextOccurrence, utcTodayISO } from '@/lib/forecast';
import {
  autoCategorize,
  SUBSCRIPTION_CATEGORIES,
  type Cycle,
  type Subscription,
  type SubStatus,
} from '@/lib/utils';

type AddModalProps = {
  onClose: () => void;
  subscription?: Subscription;
  onSaved?: (subscription: Subscription) => void;
};

export default function AddModal({ onClose, subscription, onSaved }: AddModalProps) {
  const router = useRouter();
  const titleId = useId();
  const editing = Boolean(subscription);
  const [name, setName] = useState(subscription?.name ?? '');
  const [price, setPrice] = useState(subscription ? String(subscription.price) : '');
  const [cycle, setCycle] = useState<Cycle>(subscription?.cycle ?? 'monthly');
  const [category, setCategory] = useState(subscription?.category ?? 'Other');
  const [nextChargeDate, setNextChargeDate] = useState(
    subscription?.next_charge_date ?? nextOccurrence(utcTodayISO(), subscription?.cycle ?? 'monthly')
  );
  const [lastUsedDate, setLastUsedDate] = useState(subscription?.last_used_date ?? '');
  const [status, setStatus] = useState<SubStatus>(subscription?.status ?? 'active');
  const [notes, setNotes] = useState(subscription?.notes ?? '');
  const [categoryTouched, setCategoryTouched] = useState(editing);
  const [dateTouched, setDateTouched] = useState(editing);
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

  const updateName = (value: string) => {
    setName(value);
    if (!categoryTouched) setCategory(autoCategorize(value));
  };

  const updateCycle = (value: Cycle) => {
    setCycle(value);
    if (!dateTouched) setNextChargeDate(nextOccurrence(utcTodayISO(), value));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch(
        editing ? `/api/subscriptions/${subscription!.id}` : '/api/subscriptions',
        {
          method: editing ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            price,
            cycle,
            category,
            next_charge_date: nextChargeDate || null,
            last_used_date: lastUsedDate || null,
            status,
            notes,
          }),
        }
      );
      const body = await response.json().catch(() => null) as Subscription | { error?: string } | null;
      if (!response.ok) {
        setError(body && 'error' in body && body.error ? body.error : 'Could not save the subscription.');
        return;
      }

      onSaved?.(body as Subscription);
      router.refresh();
      onClose();
    } catch {
      setError('Could not reach RecurCue. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4 py-6 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-full w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-slate-100 bg-white/95 px-6 py-5 backdrop-blur">
          <div>
            <h2 id={titleId} className="display text-2xl font-medium">
              {editing ? 'Edit subscription' : 'Add subscription'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {editing ? 'Keep cost, renewal, and usage details accurate.' : 'Add the details RecurCue needs for useful forecasts.'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="icon-button" aria-label="Close dialog">
            <X size={19} />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className="field-label">Service name</span>
              <input
                autoFocus
                value={name}
                onChange={(event) => updateName(event.target.value)}
                placeholder="e.g. Spotify"
                required
                maxLength={120}
                className="field"
              />
            </label>

            <label>
              <span className="field-label">Price (USD)</span>
              <input
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                type="number"
                min="0"
                max="99999999.99"
                step="0.01"
                inputMode="decimal"
                required
                placeholder="9.99"
                className="field"
              />
            </label>

            <label>
              <span className="field-label">Category</span>
              <input
                list="recurcue-categories"
                value={category}
                onChange={(event) => {
                  setCategoryTouched(true);
                  setCategory(event.target.value);
                }}
                maxLength={60}
                required
                className="field"
              />
              <datalist id="recurcue-categories">
                {SUBSCRIPTION_CATEGORIES.map((option) => <option key={option} value={option} />)}
              </datalist>
            </label>
          </div>

          <fieldset>
            <legend className="field-label">Billing cycle</legend>
            <div className="grid grid-cols-3 gap-2">
              {(['weekly', 'monthly', 'yearly'] as const).map((option) => (
                <button
                  type="button"
                  key={option}
                  onClick={() => updateCycle(option)}
                  className={`rounded-lg px-3 py-2.5 text-sm font-medium capitalize transition ${
                    cycle === option
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                  aria-pressed={cycle === option}
                >
                  {option}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="field-label">Next charge</span>
              <input
                type="date"
                value={nextChargeDate}
                onChange={(event) => {
                  setDateTouched(true);
                  setNextChargeDate(event.target.value);
                }}
                className="field"
              />
            </label>
            <label>
              <span className="field-label">Last used</span>
              <input
                type="date"
                value={lastUsedDate}
                max={utcTodayISO()}
                onChange={(event) => setLastUsedDate(event.target.value)}
                className="field"
              />
              <span className="mt-1 block text-xs text-slate-400">Optional · powers unused alerts</span>
            </label>
            <label>
              <span className="field-label">Status</span>
              <select value={status} onChange={(event) => setStatus(event.target.value as SubStatus)} className="field">
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="canceled">Canceled</option>
              </select>
            </label>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              <div className="flex items-center gap-2 font-medium text-slate-800">
                <CalendarClock size={16} /> Forecast ready
              </div>
              <p className="mt-1 text-xs leading-relaxed">
                Active subscriptions with a next-charge date appear in calendar and cashflow views.
              </p>
            </div>
          </div>

          <label>
            <span className="field-label">Notes</span>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              maxLength={2000}
              rows={3}
              placeholder="Plan, seats, cancellation terms…"
              className="field resize-y"
            />
            <span className="mt-1 block text-right text-xs text-slate-400">{notes.length}/2000</span>
          </label>

          {error && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="btn-secondary justify-center">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="btn-primary justify-center">
              <Check size={16} />
              {loading ? 'Saving…' : editing ? 'Save changes' : 'Add subscription'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
