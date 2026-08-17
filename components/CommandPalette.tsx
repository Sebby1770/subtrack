'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BarChart3,
  Bell,
  Calendar,
  CreditCard,
  Download,
  LayoutDashboard,
  List,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import { downloadCsv, serializeSubscriptions } from '@/lib/csv';
import { buildIcs, downloadIcs } from '@/lib/ics';
import { listSubscriptions } from '@/lib/store';
import type { Subscription } from '@/lib/utils';
import { useTheme } from './ThemeProvider';

type Command = {
  id: string;
  label: string;
  hint?: string;
  icon: typeof Search;
  run: () => void | Promise<void>;
};

export default function CommandPalette({
  open,
  onClose,
  isDemo,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  isDemo: boolean;
  onAdd: () => void;
}) {
  const router = useRouter();
  const { toggleTheme, isDark } = useTheme();
  const [query, setQuery] = useState('');
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
      return;
    }
    listSubscriptions(isDemo).then(setSubs).catch(() => setSubs([]));
  }, [open, isDemo]);

  const commands = useMemo<Command[]>(
    () => [
      {
        id: 'dash',
        label: 'Go to Dashboard',
        hint: 'Overview',
        icon: LayoutDashboard,
        run: () => router.push('/dashboard'),
      },
      {
        id: 'subs',
        label: 'Go to Subscriptions',
        hint: 'List',
        icon: List,
        run: () => router.push('/subscriptions'),
      },
      {
        id: 'cal',
        label: 'Go to Calendar',
        hint: 'Charges',
        icon: Calendar,
        run: () => router.push('/calendar'),
      },
      {
        id: 'an',
        label: 'Go to Analytics',
        hint: 'Charts',
        icon: BarChart3,
        run: () => router.push('/analytics'),
      },
      {
        id: 'al',
        label: 'Go to Alerts',
        hint: 'Warnings',
        icon: Bell,
        run: () => router.push('/alerts'),
      },
      {
        id: 'set',
        label: 'Go to Settings',
        hint: 'Prefs',
        icon: Settings,
        run: () => router.push('/settings'),
      },
      {
        id: 'add',
        label: 'Add subscription',
        hint: 'New',
        icon: Plus,
        run: () => onAdd(),
      },
      {
        id: 'theme',
        label: isDark ? 'Switch to light theme' : 'Switch to dark theme',
        hint: 'Theme',
        icon: isDark ? Sun : Moon,
        run: () => toggleTheme(),
      },
      {
        id: 'csv',
        label: 'Export CSV',
        hint: 'Download',
        icon: Download,
        run: async () => {
          const rows = await listSubscriptions(isDemo);
          downloadCsv('subtrack-subscriptions.csv', serializeSubscriptions(rows));
        },
      },
      {
        id: 'ics',
        label: 'Export upcoming charges (.ics)',
        hint: 'Calendar',
        icon: Calendar,
        run: async () => {
          const rows = await listSubscriptions(isDemo);
          downloadIcs('subtrack-charges.ics', buildIcs(rows));
        },
      },
    ],
    [router, onAdd, isDark, toggleTheme, isDemo]
  );

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    const cmds = commands.filter((c) => c.label.toLowerCase().includes(q));
    const subCmds: Command[] = subs
      .filter((s) => !q || s.name.toLowerCase().includes(q))
      .map((s) => ({
        id: `sub-${s.id}`,
        label: s.name,
        hint: 'Edit',
        icon: CreditCard,
        run: () => {
          window.dispatchEvent(new CustomEvent('subtrack:edit', { detail: s }));
        },
      }));
    return [...cmds, ...subCmds];
  }, [commands, query, subs]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, filtered.length]);

  useEffect(() => {
    itemRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const runItem = async (item?: Command) => {
    if (!item) return;
    onClose();
    await item.run();
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-slate-900/40 backdrop-blur-sm px-4 pt-[15vh]" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-100 dark:border-slate-800">
          <Search size={16} className="text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                void runItem(filtered[activeIndex]);
              }
            }}
            placeholder="Jump to a page, edit a sub, export…"
            className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-slate-400"
          />
          <kbd className="text-[10px] text-slate-400 border border-slate-200 dark:border-slate-700 rounded px-1.5 py-0.5">esc</kbd>
        </div>
        <div className="max-h-80 overflow-y-auto py-2" role="listbox">
          {filtered.length === 0 && <div className="px-4 py-6 text-sm text-slate-500 text-center">No matching commands</div>}
          {filtered.map((c, i) => {
            const Icon = c.icon;
            const active = i === activeIndex;
            return (
              <button
                key={c.id}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                role="option"
                aria-selected={active}
                onMouseEnter={() => setActiveIndex(i)}
                onClick={() => void runItem(c)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm transition ${
                  active ? 'bg-slate-50 dark:bg-slate-800' : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Icon size={16} className="text-slate-500" />
                <span className="flex-1 text-slate-800 dark:text-slate-100">{c.label}</span>
                {c.hint && <span className="text-[11px] text-slate-400">{c.hint}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
