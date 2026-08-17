'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard,
  List,
  BarChart3,
  Bell,
  Plus,
  CreditCard,
  LogOut,
  Sparkles,
  Menu,
  X,
  Settings,
  Calendar,
  Search,
} from 'lucide-react';
import { tryCreateClient } from '@/lib/supabase/client';
import { exitDemo } from '@/lib/demo';
import type { AppProfile } from '@/lib/session';
import type { Subscription } from '@/lib/utils';
import { useLiveProfile } from '@/lib/store';
import AddModal from './AddModal';
import Paywall from './Paywall';
import CommandPalette from './CommandPalette';

const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/subscriptions', label: 'Subscriptions', icon: List },
  { href: '/calendar', label: 'Calendar', icon: Calendar },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/alerts', label: 'Alerts', icon: Bell },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export default function AppShell({
  children,
  isPro,
  email,
  isDemo,
  profile,
}: {
  children: React.ReactNode;
  isPro: boolean;
  email: string;
  isDemo: boolean;
  profile: AppProfile;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [showAdd, setShowAdd] = useState(false);
  const [editSub, setEditSub] = useState<Subscription | null>(null);
  const [showPaywall, setShowPaywall] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [liveProfile] = useLiveProfile(
    {
      email: profile.email || email,
      is_pro: isPro,
      display_name: profile.display_name || '',
      monthly_budget: profile.monthly_budget,
      currency: profile.currency || 'USD',
    },
    isDemo
  );

  useEffect(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('upgraded')) {
      router.refresh();
    }
  }, [router]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    const onEdit = (e: Event) => {
      const detail = (e as CustomEvent<Subscription>).detail;
      if (detail) setEditSub(detail);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('subtrack:edit', onEdit as EventListener);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('subtrack:edit', onEdit as EventListener);
    };
  }, []);

  const signOut = async () => {
    if (isDemo) {
      exitDemo();
      return;
    }
    const supabase = tryCreateClient();
    if (supabase) await supabase.auth.signOut();
    window.location.href = '/';
  };

  const tabLabel = NAV.find((n) => pathname?.startsWith(n.href))?.label ?? 'Dashboard';
  const subtitle: Record<string, string> = {
    Dashboard: 'Your subscription overview',
    Subscriptions: 'All your tracked subs',
    Calendar: 'Upcoming charges this month',
    Analytics: 'Spending insights and trends',
    Alerts: 'Smart recommendations',
    Settings: 'Preferences and account',
  };

  const display = liveProfile.display_name || email;

  return (
    <div className="min-h-screen">
      <aside
        className={`fixed left-0 top-0 h-full w-64 bg-white dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800 px-5 py-7 flex-col z-30 ${
          mobileOpen ? 'flex' : 'hidden md:flex'
        }`}
      >
        <div className="flex items-center gap-2.5 mb-10 px-2">
          <div className="w-8 h-8 bg-slate-900 dark:bg-slate-100 rounded-lg flex items-center justify-center">
            <CreditCard size={16} className="text-white dark:text-slate-900" />
          </div>
          <span className="display text-xl font-medium">SubTrack</span>
          {(isPro || isDemo) && (
            <span className="ml-auto text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200 px-1.5 py-0.5 rounded">
              {isDemo ? 'DEMO' : 'PRO'}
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
                  active
                    ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-900'
                }`}
              >
                <Icon size={17} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 mt-4">
          <div className="px-3 mb-1 text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{display}</div>
          <div className="px-3 mb-3 text-xs text-slate-500 truncate">{liveProfile.email || email}</div>
          <button
            onClick={() => setPaletteOpen(true)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-900 transition"
          >
            <Search size={16} /> Command palette
            <kbd className="ml-auto text-[10px] border border-slate-200 dark:border-slate-700 rounded px-1.5 py-0.5">⌘K</kbd>
          </button>
          <button
            onClick={signOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-900 transition"
          >
            <LogOut size={16} /> {isDemo ? 'Exit demo' : 'Sign out'}
          </button>
        </div>
      </aside>

      <div className="md:ml-64">
        <header className="sticky top-0 z-20 bg-[#fafaf9]/80 dark:bg-[#0c0f14]/80 backdrop-blur-md border-b border-slate-200/60 dark:border-slate-800 px-6 md:px-10 py-5 flex items-center justify-between gap-3">
          <button className="md:hidden" onClick={() => setMobileOpen(!mobileOpen)}>
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
          <div className="flex-1">
            <h1 className="display text-2xl md:text-3xl font-medium">{tabLabel}</h1>
            <p className="text-sm text-slate-500 mt-0.5 hidden md:block">{subtitle[tabLabel]}</p>
          </div>
          <div className="flex items-center gap-2 md:gap-3">
            {!isPro && !isDemo && (
              <button
                onClick={() => setShowPaywall(true)}
                className="hidden sm:flex items-center gap-1.5 text-sm font-medium text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-full hover:bg-amber-100 transition dark:bg-amber-950 dark:text-amber-200 dark:border-amber-800"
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

      {(showAdd || editSub) && (
        <AddModal
          onClose={() => {
            setShowAdd(false);
            setEditSub(null);
          }}
          initial={editSub}
          isDemo={isDemo}
          defaultCurrency={liveProfile.currency}
        />
      )}
      {showPaywall && <Paywall onClose={() => setShowPaywall(false)} />}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        isDemo={isDemo}
        onAdd={() => setShowAdd(true)}
      />
    </div>
  );
}
