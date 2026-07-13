'use client';

import { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard, List, BarChart3, Bell, Plus, CreditCard, LogOut, Sparkles, Menu, X, Settings,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import AddModal from './AddModal';
import Paywall from './Paywall';

const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/subscriptions', label: 'Subscriptions', icon: List },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/alerts', label: 'Alerts', icon: Bell },
  { href: '/account', label: 'Account', icon: Settings },
];

export default function AppShell({
  children,
  isPro,
  email,
}: {
  children: React.ReactNode;
  isPro: boolean;
  email: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [showAdd, setShowAdd] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const supabase = createClient();

  // After Stripe success redirect, refresh server data to pick up is_pro
  useEffect(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('upgraded')) {
      router.refresh();
    }
  }, [router]);

  // Let any child (e.g. the dashboard empty state) open the Add modal.
  useEffect(() => {
    const open = () => setShowAdd(true);
    window.addEventListener('subtrack:open-add', open);
    return () => window.removeEventListener('subtrack:open-add', open);
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    window.location.href = '/';
  };

  const openBillingPortal = async () => {
    const res = await fetch('/api/stripe/portal', { method: 'POST' });
    const { url, error } = await res.json();
    if (error) {
      alert(error);
      return;
    }
    window.location.href = url;
  };

  const tabLabel = NAV.find(n => pathname?.startsWith(n.href))?.label ?? 'Dashboard';
  const subtitle: Record<string, string> = {
    Dashboard: 'Your subscription overview',
    Subscriptions: 'All your tracked subs',
    Analytics: 'Spending insights and trends',
    Alerts: 'Smart recommendations',
    Account: 'Your data and account settings',
  };

  return (
    <div className="min-h-screen">
      {/* Sidebar — desktop */}
      <aside className={`fixed left-0 top-0 h-full w-64 bg-white border-r border-slate-200 px-5 py-7 flex-col z-30 ${mobileOpen ? 'flex' : 'hidden md:flex'}`}>
        <div className="flex items-center gap-2.5 mb-10 px-2">
          <div className="w-8 h-8 bg-slate-900 rounded-lg flex items-center justify-center">
            <CreditCard size={16} className="text-white" />
          </div>
          <span className="display text-xl font-medium">SubTrack</span>
          {isPro && (
            <span className="ml-auto text-[10px] font-semibold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
              PRO
            </span>
          )}
        </div>

        <nav className="space-y-1 flex-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname?.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                  active ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icon size={17} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 pt-4 mt-4">
          <div className="px-3 mb-3 text-xs text-slate-500 truncate">{email}</div>
          {isPro && (
            <button
              onClick={openBillingPortal}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-500 hover:bg-slate-50 transition"
            >
              <Settings size={16} /> Manage subscription
            </button>
          )}
          <button
            onClick={signOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-500 hover:bg-slate-50 transition"
          >
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      <div className="md:ml-64">
        <header className="sticky top-0 z-20 bg-[#fafaf9]/80 backdrop-blur-md border-b border-slate-200/60 px-6 md:px-10 py-5 flex items-center justify-between gap-3">
          <button className="md:hidden" onClick={() => setMobileOpen(!mobileOpen)}>
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
          <div className="flex-1">
            <h1 className="display text-2xl md:text-3xl font-medium">{tabLabel}</h1>
            <p className="text-sm text-slate-500 mt-0.5 hidden md:block">{subtitle[tabLabel]}</p>
          </div>
          <div className="flex items-center gap-2 md:gap-3">
            {!isPro && (
              <button
                onClick={() => setShowPaywall(true)}
                className="hidden sm:flex items-center gap-1.5 text-sm font-medium text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-full hover:bg-amber-100 transition"
              >
                <Sparkles size={14} /> Upgrade
              </button>
            )}
            <button onClick={() => setShowAdd(true)} className="btn-primary">
              <Plus size={16} /> <span className="hidden sm:inline">Add subscription</span>
            </button>
          </div>
        </header>

        <main className="px-6 md:px-10 py-8">{children}</main>
      </div>

      {showAdd && <AddModal onClose={() => setShowAdd(false)} />}
      {showPaywall && <Paywall onClose={() => setShowPaywall(false)} />}
    </div>
  );
}
