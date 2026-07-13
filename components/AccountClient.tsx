'use client';

import { useState } from 'react';
import { Download, Trash2, ShieldCheck } from 'lucide-react';

export default function AccountClient({ email, isPro }: { email: string; isPro: boolean }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const deleteAccount = async () => {
    setDeleting(true);
    setError('');
    try {
      const res = await fetch('/api/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: 'DELETE' }),
      });
      if (!res.ok) {
        const { error } = await res.json().catch(() => ({ error: 'Delete failed' }));
        setError(error ?? 'Delete failed');
        setDeleting(false);
        return;
      }
      window.location.href = '/';
    } catch {
      setError('Network error. Please try again.');
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="card p-6">
        <div className="flex items-center gap-2 text-slate-900 font-medium">
          <ShieldCheck size={18} /> Account
        </div>
        <dl className="mt-4 text-sm">
          <div className="flex justify-between py-2 border-b border-slate-100">
            <dt className="text-slate-500">Email</dt>
            <dd className="text-slate-900">{email}</dd>
          </div>
          <div className="flex justify-between py-2">
            <dt className="text-slate-500">Plan</dt>
            <dd className="text-slate-900">{isPro ? 'Pro' : 'Free'}</dd>
          </div>
        </dl>
      </div>

      <div className="card p-6">
        <h2 className="text-slate-900 font-medium">Your data</h2>
        <p className="text-sm text-slate-500 mt-1">
          Download everything we hold about you as a JSON file.
        </p>
        <a href="/api/account" className="btn-primary mt-4" download>
          <Download size={16} /> Export my data
        </a>
      </div>

      <div className="card p-6 border-red-200">
        <h2 className="text-red-700 font-medium">Danger zone</h2>
        <p className="text-sm text-slate-500 mt-1">
          Permanently delete your account and all of your subscriptions. This cannot be undone.
          {isPro && ' Cancel your Pro subscription in the billing portal first to stop future charges.'}
        </p>

        {!confirmOpen ? (
          <button
            onClick={() => setConfirmOpen(true)}
            className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 px-4 py-2 rounded-lg hover:bg-red-100 transition"
          >
            <Trash2 size={16} /> Delete my account
          </button>
        ) : (
          <div className="mt-4 space-y-3">
            <label className="text-sm text-slate-600 block">
              Type <span className="font-mono font-semibold">DELETE</span> to confirm:
            </label>
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-red-400"
              placeholder="DELETE"
            />
            {error && <p className="text-xs text-red-600">{error}</p>}
            <div className="flex gap-2">
              <button
                disabled={confirmText !== 'DELETE' || deleting}
                onClick={deleteAccount}
                className="inline-flex items-center gap-2 text-sm font-medium text-white bg-red-600 px-4 py-2 rounded-lg hover:bg-red-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Trash2 size={16} /> {deleting ? 'Deleting…' : 'Permanently delete'}
              </button>
              <button
                onClick={() => {
                  setConfirmOpen(false);
                  setConfirmText('');
                  setError('');
                }}
                className="text-sm text-slate-500 px-4 py-2 hover:text-slate-900"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
