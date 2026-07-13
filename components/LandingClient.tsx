'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  CreditCard, Check, BarChart3, Bell, Sparkles, ShieldCheck, TrendingDown,
  Wallet, LineChart, Tags, ChevronDown,
} from 'lucide-react';
import AnimatedContent from '@/components/AnimatedContent';

const FEATURES = [
  { icon: BarChart3, title: 'See everything in one place', text: 'Every recurring charge — streaming, software, gym, that free trial you forgot — with monthly and yearly totals at a glance.' },
  { icon: Bell, title: 'Never get surprise-charged', text: 'Smart alerts before a renewal hits, plus nudges on duplicate and unused subscriptions you can safely cancel.' },
  { icon: Tags, title: 'Automatic categories', text: 'New subscriptions are sorted into categories instantly, so your spending breakdown builds itself.' },
  { icon: LineChart, title: 'Spending trends & forecasts', text: 'Watch your spend over time and get a forecast of where it is heading, so there are no month-end surprises.' },
  { icon: Sparkles, title: 'AI cancel suggestions', text: 'Get specific, ranked recommendations on what to cancel first to claw back the most money.' },
  { icon: ShieldCheck, title: 'Private by design', text: 'Your data is isolated per-account with row-level security. We never see your card details and never sell your data.' },
];

const PRO_FEATURES = [
  'Everything in Free',
  'AI cancel suggestions',
  'Spend forecasting',
  'Smart duplicate & unused alerts',
  'Advanced analytics',
  'One-click data export',
];

const FREE_FEATURES = [
  'Track unlimited subscriptions',
  'Monthly & yearly totals',
  'Category breakdown',
  'Renewal reminders',
  'Mobile friendly',
];

const FAQS = [
  { q: 'Do you connect to my bank or store my card?', a: 'No. You add subscriptions yourself, so SubTrack never touches your bank account or card number. Payments for Pro are handled entirely by Stripe.' },
  { q: 'How does the free tier work?', a: 'Free forever — track unlimited subscriptions, see your totals and category breakdown, and get renewal reminders. Upgrade to Pro only if you want the AI insights and forecasting.' },
  { q: 'Can I cancel Pro anytime?', a: 'Yes. Cancel in one click from the billing portal and you keep Pro until the end of the period you already paid for. No lock-in.' },
  { q: 'Is my data private?', a: 'Every row is protected by database row-level security, so no one else can ever see your subscriptions. We do not sell your data, and you can export or permanently delete everything from your account page.' },
  { q: 'How do reminders know when I will be charged?', a: 'You enter each subscription’s billing cycle when you add it, and SubTrack tracks the next charge date and reminds you before it hits.' },
];

export default function LandingClient() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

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
      <nav className="sticky top-0 z-30 bg-[#fafaf9]/80 backdrop-blur-md border-b border-slate-200/60 px-6 md:px-10 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-slate-900 rounded-lg flex items-center justify-center">
            <CreditCard size={16} className="text-white" />
          </div>
          <span className="display text-xl font-medium">SubTrack</span>
        </div>
        <div className="flex items-center gap-6 text-sm">
          <a href="#features" className="hidden sm:inline text-slate-500 hover:text-slate-900">Features</a>
          <a href="#pricing" className="hidden sm:inline text-slate-500 hover:text-slate-900">Pricing</a>
          <a href="#faq" className="hidden sm:inline text-slate-500 hover:text-slate-900">FAQ</a>
          <a href="#get-started" className="btn-primary !py-2">Get started</a>
        </div>
      </nav>

      {/* Hero + auth */}
      <div className="max-w-6xl mx-auto px-6 md:px-10 pt-12 md:pt-20 pb-16 grid md:grid-cols-2 gap-12 items-center">
        <div>
          <AnimatedContent direction="horizontal" distance={70} reverse duration={0.9}>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full mb-5">
              <Sparkles size={12} /> Now with AI insights
            </div>
            <h1 className="display text-5xl md:text-6xl font-medium leading-[1.05] text-slate-900">
              Stop paying for subscriptions you forgot about.
            </h1>
            <p className="text-lg text-slate-600 mt-5 leading-relaxed">
              The average person wastes <strong className="text-slate-900">$200+ a month</strong> on
              forgotten subscriptions. SubTrack shows every recurring charge in one place, warns you
              before renewals, and tells you exactly what to cancel.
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

        <AnimatedContent direction="horizontal" distance={70} duration={0.9} delay={0.15} className="card p-8" id="get-started">
          <h2 className="display text-2xl font-medium mb-1">
            {mode === 'signin' ? 'Welcome back' : 'Start tracking free'}
          </h2>
          <p className="text-sm text-slate-500 mb-6">
            {mode === 'signin' ? 'Sign in to your dashboard' : 'Free forever — no card required'}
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
              {loading ? 'Loading...' : mode === 'signin' ? 'Sign in' : 'Create free account'}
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

      {/* Trust stats */}
      <div className="border-y border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 md:px-10 py-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          {[
            { stat: '$200+', label: 'wasted per month, on average' },
            { stat: '12', label: 'subscriptions the typical person has' },
            { stat: '1 tap', label: 'to see your true monthly spend' },
            { stat: '$0', label: 'to start — free forever' },
          ].map(({ stat, label }) => (
            <div key={label}>
              <div className="display text-3xl md:text-4xl font-medium text-slate-900">{stat}</div>
              <div className="text-xs text-slate-500 mt-1.5 leading-snug">{label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Features */}
      <section id="features" className="max-w-6xl mx-auto px-6 md:px-10 py-20">
        <div className="max-w-2xl">
          <h2 className="display text-3xl md:text-4xl font-medium text-slate-900">
            Everything you need to take back control
          </h2>
          <p className="text-slate-600 mt-3">
            SubTrack turns a pile of forgotten charges into a clear picture — and a plan to spend less.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-10">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card p-6">
              <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center mb-4">
                <Icon size={18} className="text-slate-700" />
              </div>
              <h3 className="font-medium text-slate-900">{title}</h3>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Product preview mock */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-6xl mx-auto px-6 md:px-10 py-20 grid md:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 bg-slate-100 px-3 py-1 rounded-full mb-4">
              <TrendingDown size={12} /> Find the money you&apos;re leaking
            </div>
            <h2 className="display text-3xl md:text-4xl font-medium text-slate-900">
              Your subscriptions, finally organised
            </h2>
            <p className="text-slate-600 mt-3 leading-relaxed">
              Add a subscription in seconds and SubTrack does the rest — categorising it, tracking the
              next charge, and rolling it into your totals. Duplicates and unused services get flagged
              automatically.
            </p>
            <a href="#get-started" className="btn-primary mt-6 inline-flex">Try it free</a>
          </div>
          {/* CSS-only dashboard mock */}
          <div className="card p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <div className="text-xs text-slate-500">Monthly spend</div>
                <div className="display text-3xl font-medium text-slate-900">$164.93</div>
              </div>
              <div className="text-xs text-emerald-700 bg-emerald-50 px-2 py-1 rounded-full font-medium">
                ↓ $42 saveable
              </div>
            </div>
            <div className="space-y-2.5">
              {[
                { name: 'Netflix', cat: 'Streaming', price: '$15.49', c: 'bg-red-100 text-red-700' },
                { name: 'Spotify', cat: 'Music', price: '$10.99', c: 'bg-green-100 text-green-700' },
                { name: 'Adobe CC', cat: 'Software', price: '$54.99', c: 'bg-blue-100 text-blue-700' },
                { name: 'Gym', cat: 'Health', price: '$39.00', c: 'bg-amber-100 text-amber-700' },
              ].map((s) => (
                <div key={s.name} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50">
                  <div className="flex items-center gap-3">
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${s.c}`}>{s.cat}</span>
                    <span className="text-sm text-slate-800">{s.name}</span>
                  </div>
                  <span className="text-sm font-medium text-slate-900">{s.price}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg p-2.5">
              <Sparkles size={13} /> AI: you have 2 music apps — cancel one to save $10.99/mo.
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="max-w-5xl mx-auto px-6 md:px-10 py-20">
        <div className="text-center max-w-xl mx-auto">
          <h2 className="display text-3xl md:text-4xl font-medium text-slate-900">Simple, honest pricing</h2>
          <p className="text-slate-600 mt-3">Start free. Upgrade to Pro when you want the AI to do the thinking for you.</p>
        </div>
        <div className="grid md:grid-cols-2 gap-6 mt-10">
          <div className="card p-8">
            <div className="flex items-center gap-2 text-slate-500"><Wallet size={16} /> Free</div>
            <div className="mt-3"><span className="display text-4xl font-medium">$0</span><span className="text-slate-500 text-sm"> / forever</span></div>
            <a href="#get-started" className="mt-5 w-full inline-flex justify-center text-sm font-medium border border-slate-300 rounded-lg py-2.5 hover:bg-slate-50 transition">Get started</a>
            <ul className="mt-6 space-y-2.5">
              {FREE_FEATURES.map((f) => (
                <li key={f} className="flex items-center gap-2.5 text-sm text-slate-700">
                  <Check size={15} className="text-slate-400 shrink-0" /> {f}
                </li>
              ))}
            </ul>
          </div>
          <div className="card p-8 ring-2 ring-slate-900 relative">
            <span className="absolute -top-3 left-8 text-[10px] font-semibold bg-slate-900 text-white px-2.5 py-1 rounded-full">MOST POPULAR</span>
            <div className="flex items-center gap-2 text-amber-700"><Sparkles size={16} /> Pro</div>
            <div className="mt-3"><span className="display text-4xl font-medium">$5</span><span className="text-slate-500 text-sm"> / month</span></div>
            <a href="#get-started" className="mt-5 w-full btn-primary justify-center">Start with Pro</a>
            <ul className="mt-6 space-y-2.5">
              {PRO_FEATURES.map((f) => (
                <li key={f} className="flex items-center gap-2.5 text-sm text-slate-700">
                  <Check size={15} className="text-emerald-600 shrink-0" /> {f}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-3xl mx-auto px-6 md:px-10 py-20">
        <h2 className="display text-3xl md:text-4xl font-medium text-slate-900 text-center">Questions, answered</h2>
        <div className="mt-10 divide-y divide-slate-200 border-y border-slate-200">
          {FAQS.map(({ q, a }, i) => (
            <div key={q}>
              <button
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                className="w-full flex items-center justify-between gap-4 py-5 text-left"
                aria-expanded={openFaq === i}
              >
                <span className="font-medium text-slate-900">{q}</span>
                <ChevronDown size={18} className={`shrink-0 text-slate-400 transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
              </button>
              {openFaq === i && <p className="text-sm text-slate-600 leading-relaxed pb-5 -mt-1">{a}</p>}
            </div>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="max-w-6xl mx-auto px-6 md:px-10 pb-24">
        <div className="rounded-3xl bg-slate-900 px-8 md:px-14 py-14 text-center">
          <h2 className="display text-3xl md:text-4xl font-medium text-white">
            Find out what you&apos;re really spending.
          </h2>
          <p className="text-slate-300 mt-3 max-w-xl mx-auto">
            It takes two minutes to set up and it&apos;s free. Most people are surprised by their first total.
          </p>
          <a href="#get-started" className="inline-flex mt-7 bg-white text-slate-900 font-medium px-6 py-3 rounded-lg hover:bg-slate-100 transition">
            Create your free account
          </a>
        </div>
      </section>
    </div>
  );
}
