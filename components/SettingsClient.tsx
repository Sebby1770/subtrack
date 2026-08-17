'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink, LogOut } from 'lucide-react';
import { CURRENCIES } from '@/lib/utils';
import { exitDemo } from '@/lib/demo';
import { saveProfile, useLiveProfile } from '@/lib/store';
import { tryCreateClient } from '@/lib/supabase/client';
import type { AppProfile } from '@/lib/session';
import { useTheme } from './ThemeProvider';

export default function SettingsClient({
  isDemo,
  profile: initial,
  isPro,
}: {
  isDemo: boolean;
  profile: AppProfile;
  isPro: boolean;
}) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [profile, setProfile] = useLiveProfile(
    {
      email: initial.email,
      is_pro: isPro,
      display_name: initial.display_name || '',
      monthly_budget: initial.monthly_budget,
      currency: initial.currency || 'USD',
    },
    isDemo
  );
  const [name, setName] = useState(profile.display_name || '');
  const [budget, setBudget] = useState(profile.monthly_budget != null ? String(profile.monthly_budget) : '');
  const [currency, setCurrency] = useState(profile.currency || 'USD');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const next = await saveProfile(
        {
          display_name: name,
          monthly_budget: budget === '' ? null : Number(budget),
          currency,
        },
        isDemo
      );
      setProfile(next);
      setMessage('Saved.');
      router.refresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  const signOut = async () => {
    if (isDemo) {
      exitDemo();
      return;
    }
    const supabase = tryCreateClient();
    if (supabase) await supabase.auth.signOut();
    window.location.href = '/';
  };

  const openPortal = async () => {
    const res = await fetch('/api/stripe/portal', { method: 'POST' });
    const { url, error } = await res.json();
    if (error) {
      setMessage(error);
      return;
    }
    window.location.href = url;
  };

  return (
    <div className="max-w-xl space-y-5">
      <form onSubmit={save} className="card p-6 space-y-4">
        <div>
          <h3 className="font-semibold">Profile</h3>
          <p className="text-xs text-slate-500 mt-0.5">{isDemo ? 'Stored locally in this browser' : 'Saved to your account'}</p>
        </div>
        <div>
          <label className="text-sm font-medium text-slate-700 dark:text-slate-300 block mb-1.5">Display name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder="Your name" />
        </div>
        <div>
          <label className="text-sm font-medium text-slate-700 dark:text-slate-300 block mb-1.5">Email</label>
          <input value={profile.email || initial.email} disabled className="input opacity-70" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 block mb-1.5">Monthly budget</label>
            <input
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              type="number"
              step="0.01"
              min="0"
              className="input"
              placeholder="80"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 block mb-1.5">Currency</label>
            <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="input">
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
        {message && <div className="text-xs text-slate-500">{message}</div>}
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? 'Saving…' : 'Save preferences'}
        </button>
      </form>

      <div className="card p-6 space-y-3">
        <div>
          <h3 className="font-semibold">Theme</h3>
          <p className="text-xs text-slate-500 mt-0.5">Persisted in this browser · defaults to system preference</p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(['light', 'dark', 'system'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTheme(t)}
              className={`py-2.5 rounded-lg text-sm font-medium capitalize transition ${
                theme === t
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {!isDemo && (
        <div className="card p-6 space-y-3">
          <div>
            <h3 className="font-semibold">Billing</h3>
            <p className="text-xs text-slate-500 mt-0.5">{isPro ? 'Manage your Pro subscription' : 'Upgrade from the paywall to unlock Pro'}</p>
          </div>
          <button type="button" onClick={openPortal} className="btn-secondary">
            <ExternalLink size={14} /> Open Stripe customer portal
          </button>
        </div>
      )}

      <div className="card p-6 space-y-3">
        <div>
          <h3 className="font-semibold">{isDemo ? 'Demo session' : 'Session'}</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {isDemo ? 'Clears the demo cookie and local seed data' : 'Sign out of your account'}
          </p>
        </div>
        <button type="button" onClick={signOut} className="btn-secondary">
          <LogOut size={14} /> {isDemo ? 'Exit demo' : 'Sign out'}
        </button>
      </div>
    </div>
  );
}
