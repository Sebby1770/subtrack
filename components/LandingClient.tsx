'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { CreditCard, Check, BarChart3, Bell, Sparkles } from 'lucide-react';
import AnimatedContent from '@/components/AnimatedContent';

export default function LandingClient() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const supabase = createClient();

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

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

  return (
    <div className="min-h-screen">
      {/* Nav */}
      <nav className="px-6 md:px-10 py-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-slate-900 rounded-lg flex items-center justify-center">
            <CreditCard size={16} className="text-white" />
          </div>
          <span className="display text-xl font-medium">SubTrack</span>
        </div>
        <a href="/status" className="text-sm text-slate-500 hover:text-slate-900">
          Status
        </a>
      </nav>

      {/* Hero + auth */}
      <div className="max-w-6xl mx-auto px-6 md:px-10 pt-12 md:pt-20 pb-16 grid md:grid-cols-2 gap-12 items-center">
        <div>
          <AnimatedContent direction="horizontal" distance={70} reverse duration={0.9}>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full mb-5">
              <Sparkles size={12} /> Now with AI insights
            </div>
            <h1 className="display text-5xl md:text-6xl font-medium leading-[1.05] text-slate-900">
              Take control of your subscriptions.
            </h1>
            <p className="text-lg text-slate-600 mt-5 leading-relaxed">
              Track every recurring charge, spot duplicates, and cancel what you don&apos;t use. The average person wastes $200/month on forgotten subscriptions.
            </p>
          </AnimatedContent>
          <div className="mt-8 space-y-3">
            {[
              { icon: BarChart3, text: 'Spending analytics across all your subs' },
              { icon: Bell, text: 'Smart alerts before you get charged' },
              { icon: Sparkles, text: 'AI suggestions on what to cancel' },
            ].map(({ icon: Icon, text }, i) => (
              <AnimatedContent key={text} distance={30} duration={0.6} delay={0.35 + i * 0.12}>
                <div className="flex items-center gap-3 text-slate-700">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center">
                    <Icon size={16} />
                  </div>
                  <span className="text-sm">{text}</span>
                </div>
              </AnimatedContent>
            ))}
          </div>
        </div>

        <AnimatedContent direction="horizontal" distance={70} duration={0.9} delay={0.15} className="card p-8">
          <h2 className="display text-2xl font-medium mb-1">
            {mode === 'signin' ? 'Welcome back' : 'Create your account'}
          </h2>
          <p className="text-sm text-slate-500 mb-6">
            {mode === 'signin' ? 'Sign in to your dashboard' : 'Free forever, upgrade anytime'}
          </p>

          <form onSubmit={handleAuth} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-slate-700 block mb-1.5">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-slate-400"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 block mb-1.5">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-slate-400"
                placeholder="••••••••"
              />
            </div>
            {message && (
              <div className="text-xs p-2.5 rounded-lg bg-slate-50 text-slate-700">{message}</div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full btn-primary justify-center"
            >
              {loading ? 'Loading...' : mode === 'signin' ? 'Sign in' : 'Sign up'}
            </button>
          </form>

          <button
            onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
            className="w-full text-center text-sm text-slate-500 hover:text-slate-900 mt-4"
          >
            {mode === 'signin' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
          </button>
        </AnimatedContent>
      </div>
    </div>
  );
}
