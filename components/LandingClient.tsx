'use client';

import { useState } from 'react';
import {
  CreditCard,
  Check,
  BarChart3,
  Bell,
  Sparkles,
  Calendar,
  Moon,
  Download,
  Play,
} from 'lucide-react';
import { tryCreateClient } from '@/lib/supabase/client';

export default function LandingClient({ supabaseConfigured }: { supabaseConfigured: boolean }) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    const supabase = tryCreateClient();
    if (!supabase) {
      setMessage('Auth is not configured. Use the live demo instead.');
      setLoading(false);
      return;
    }

    if (mode === 'signup') {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) setMessage(error.message);
      else setMessage('Check your email to confirm your account.');
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMessage(error.message);
      else window.location.href = '/dashboard';
    }
    setLoading(false);
  };

  const handleGoogle = async () => {
    setOauthLoading(true);
    setMessage('');
    const supabase = tryCreateClient();
    if (!supabase) {
      setMessage('Google sign-in is not configured. Try the live demo.');
      setOauthLoading(false);
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      setMessage(error.message || 'Google sign-in is not available. Enable it in Supabase Auth providers.');
      setOauthLoading(false);
    }
  };

  return (
    <div className="min-h-screen">
      <nav className="px-6 md:px-10 py-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-slate-900 dark:bg-slate-100 rounded-lg flex items-center justify-center">
            <CreditCard size={16} className="text-white dark:text-slate-900" />
          </div>
          <span className="display text-xl font-medium">SubTrack</span>
        </div>
        <a href="/demo" className="btn-primary">
          <Play size={14} /> Try the live demo
        </a>
      </nav>

      <div className="max-w-6xl mx-auto px-6 md:px-10 pt-12 md:pt-20 pb-16 grid md:grid-cols-2 gap-12 items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full mb-5 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-800">
            <Sparkles size={12} /> v2 — demo mode, calendar, and dark theme
          </div>
          <h1 className="display text-5xl md:text-6xl font-medium leading-[1.05] text-slate-900 dark:text-slate-50">
            Take control of your subscriptions.
          </h1>
          <p className="text-lg text-slate-600 dark:text-slate-400 mt-5 leading-relaxed">
            Track every recurring charge, spot duplicates, and cancel what you don&apos;t use. The average person wastes
            $200/month on forgotten subscriptions.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="/demo" className="btn-primary text-base px-5 py-3">
              <Play size={16} /> Try the live demo
            </a>
            <a href="#pricing" className="btn-secondary text-base px-5 py-3">
              See pricing
            </a>
          </div>
          <div className="mt-8 space-y-3">
            {[
              { icon: BarChart3, text: 'Spending analytics and a 12-month projection' },
              { icon: Bell, text: 'Alerts for unused, renewing, duplicate, and over-budget' },
              { icon: Calendar, text: 'Calendar of upcoming charges with rolled dates' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-slate-700 dark:text-slate-300">
                <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                  <Icon size={16} />
                </div>
                <span className="text-sm">{text}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-8">
          <h2 className="display text-2xl font-medium mb-1">{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h2>
          <p className="text-sm text-slate-500 mb-6">
            {mode === 'signin' ? 'Sign in to your dashboard' : 'Free forever, upgrade anytime'}
          </p>

          <button
            type="button"
            onClick={handleGoogle}
            disabled={oauthLoading}
            className="w-full flex items-center justify-center gap-2 border border-slate-200 dark:border-slate-700 rounded-lg py-2.5 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition mb-4"
          >
            <GoogleMark />
            {oauthLoading ? 'Redirecting…' : 'Continue with Google'}
          </button>
          <div className="relative mb-4">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200 dark:border-slate-800" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-2 bg-white dark:bg-slate-900 text-slate-400">or email</span>
            </div>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300 block mb-1.5">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300 block mb-1.5">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input"
                placeholder="••••••••"
              />
            </div>
            {message && (
              <div className="text-xs p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                {message}
              </div>
            )}
            {!supabaseConfigured && (
              <div className="text-xs p-2.5 rounded-lg bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                Supabase is not configured. The live demo works without any backend.
              </div>
            )}
            <button type="submit" disabled={loading} className="w-full btn-primary justify-center">
              {loading ? 'Loading...' : mode === 'signin' ? 'Sign in' : 'Sign up'}
            </button>
          </form>

          <button
            onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
            className="w-full text-center text-sm text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 mt-4"
          >
            {mode === 'signin' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
          </button>
        </div>
      </div>

      <section className="max-w-6xl mx-auto px-6 md:px-10 pb-20">
        <h2 className="display text-3xl font-medium mb-8">Everything you need to stop leaking money</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            { icon: CreditCard, title: 'Full subscription ledger', text: 'Name, price, cycle, status, notes, and a manage/cancel link for every service.' },
            { icon: Calendar, title: 'Charge calendar', text: 'Month grid of upcoming bills using rolled next-charge dates, including weekly cycles.' },
            { icon: Bell, title: 'Structured alerts', text: 'Unused over 30 days, renewing within 7 days, duplicate categories, and over-budget.' },
            { icon: BarChart3, title: 'Analytics + projection', text: 'Category spend plus a deterministic 12-month projection from current monthly cost.' },
            { icon: Download, title: 'CSV import & export', text: 'Move your list in and out. Search, filter, and sort before you cancel.' },
            { icon: Moon, title: 'Dark mode & ⌘K', text: 'Light, dark, or system theme. Jump anywhere from the command palette.' },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="card p-5">
              <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-3">
                <Icon size={16} />
              </div>
              <h3 className="font-semibold text-sm mb-1">{title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="pricing" className="max-w-6xl mx-auto px-6 md:px-10 pb-24">
        <h2 className="display text-3xl font-medium mb-8">Simple pricing</h2>
        <div className="grid md:grid-cols-2 gap-5 max-w-3xl">
          <div className="card p-7">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Free</div>
            <div className="display text-4xl font-medium mt-2">$0</div>
            <p className="text-sm text-slate-500 mt-1 mb-5">Forever, for personal tracking</p>
            <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
              {['Unlimited subscriptions', 'Dashboard, calendar, and list', 'CSV import / export', 'Basic unused & renewal alerts'].map(
                (f) => (
                  <li key={f} className="flex items-center gap-2">
                    <Check size={14} className="text-emerald-600" /> {f}
                  </li>
                )
              )}
            </ul>
          </div>
          <div className="card p-7 border-slate-900 dark:border-slate-100 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">Pro</div>
            <div className="display text-4xl font-medium mt-2">
              $5<span className="text-lg font-normal text-slate-400 dark:text-slate-500">/mo</span>
            </div>
            <p className="text-sm text-slate-400 dark:text-slate-500 mt-1 mb-5">Unlock heuristic insights</p>
            <ul className="space-y-2.5 text-sm">
              {[
                'Everything in Free',
                'Cancellation suggestions (heuristic)',
                'Spending forecasts',
                'Stripe customer portal',
              ].map((f) => (
                <li key={f} className="flex items-center gap-2">
                  <Check size={14} className="text-amber-400 dark:text-amber-700" /> {f}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-8">
          <a href="/demo" className="btn-primary">
            <Play size={14} /> Explore Pro in the live demo
          </a>
        </div>
      </section>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden>
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.707A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.961L3.964 7.293C4.672 5.163 6.656 3.58 9 3.58z"
      />
    </svg>
  );
}
