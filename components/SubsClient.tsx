'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Search, Trash2, Upload } from 'lucide-react';
import { CATEGORIES, Subscription, toMonthly, fmt, CATEGORY_COLORS } from '@/lib/utils';
import { createSubscription, deleteSubscription, useLiveSubs } from '@/lib/store';
import { downloadCsv, parseSubscriptions, serializeSubscriptions } from '@/lib/csv';
import StatusBadge from './StatusBadge';

type SortKey = 'name' | 'price' | 'next';

export default function SubsClient({
  initialSubs,
  isDemo,
  currency,
}: {
  initialSubs: Subscription[];
  isDemo: boolean;
  currency: string;
}) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState<SortKey>('name');
  const [subs] = useLiveSubs(initialSubs, isDemo);
  const fileRef = useRef<HTMLInputElement>(null);
  const [importMsg, setImportMsg] = useState('');

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    const rows = subs.filter((s) => {
      if (q && !s.name.toLowerCase().includes(q) && !(s.notes || '').toLowerCase().includes(q)) return false;
      if (category !== 'all' && s.category !== category) return false;
      if (status !== 'all' && (s.status || 'active') !== status) return false;
      return true;
    });
    rows.sort((a, b) => {
      if (sort === 'price') return b.price - a.price;
      if (sort === 'next') {
        const ad = a.next_charge_date || '9999-99-99';
        const bd = b.next_charge_date || '9999-99-99';
        return ad.localeCompare(bd);
      }
      return a.name.localeCompare(b.name);
    });
    return rows;
  }, [subs, search, category, status, sort]);

  const remove = async (id: string) => {
    if (!confirm('Delete this subscription?')) return;
    await deleteSubscription(id, isDemo);
    router.refresh();
  };

  const exportCsv = () => {
    downloadCsv('subtrack-subscriptions.csv', serializeSubscriptions(filtered.length ? filtered : subs));
  };

  const importCsv = async (file: File) => {
    const text = await file.text();
    const rows = parseSubscriptions(text);
    if (rows.length === 0) {
      setImportMsg('No valid rows found in that CSV.');
      return;
    }
    for (const row of rows) {
      await createSubscription(
        {
          name: row.name,
          price: row.price,
          cycle: row.cycle,
          category: row.category,
          status: row.status,
          next_charge_date: row.next_charge_date,
          last_used_date: row.last_used_date,
          notes: row.notes,
          url: row.url,
          currency: row.currency,
        },
        isDemo
      );
    }
    setImportMsg(`Imported ${rows.length} subscription${rows.length !== 1 ? 's' : ''}.`);
    router.refresh();
  };

  const openEdit = (s: Subscription) => {
    window.dispatchEvent(new CustomEvent('subtrack:edit', { detail: s }));
  };

  return (
    <div className="space-y-4">
      <div className="card overflow-hidden">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row gap-3 lg:items-center">
          <div className="flex items-center gap-3 flex-1">
            <Search size={16} className="text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subscriptions..."
              className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-slate-400"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="input !py-2 !px-2.5 w-auto">
              <option value="all">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="input !py-2 !px-2.5 w-auto">
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="input !py-2 !px-2.5 w-auto">
              <option value="name">Sort: name</option>
              <option value="price">Sort: price</option>
              <option value="next">Sort: next charge</option>
            </select>
            <button onClick={exportCsv} className="btn-secondary !py-2">
              <Download size={14} /> CSV
            </button>
            <button onClick={() => fileRef.current?.click()} className="btn-secondary !py-2">
              <Upload size={14} /> Import
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) importCsv(file);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        {importMsg && <div className="px-5 py-2 text-xs text-slate-500 border-b border-slate-100 dark:border-slate-800">{importMsg}</div>}

        {subs.length === 0 ? (
          <div className="p-12 text-center text-slate-500">No subscriptions yet. Add your first one to get started.</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-slate-500">No matching subscriptions.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-xs uppercase tracking-wider text-slate-500 border-b border-slate-100 dark:border-slate-800">
                  <th className="text-left font-medium px-6 py-3">Service</th>
                  <th className="text-left font-medium px-6 py-3">Category</th>
                  <th className="text-left font-medium px-6 py-3">Status</th>
                  <th className="text-left font-medium px-6 py-3">Cycle</th>
                  <th className="text-left font-medium px-6 py-3">Next charge</th>
                  <th className="text-right font-medium px-6 py-3">Price</th>
                  <th className="text-right font-medium px-6 py-3">Monthly</th>
                  <th className="px-6 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => openEdit(s)}
                    className="border-b border-slate-50 dark:border-slate-800/80 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition cursor-pointer"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-semibold text-white"
                          style={{ background: CATEGORY_COLORS[s.category] || '#cbd5e1' }}
                        >
                          {s.name[0]}
                        </div>
                        <div>
                          <div className="font-medium text-sm">{s.name}</div>
                          {s.notes && <div className="text-xs text-slate-400 truncate max-w-[200px]">{s.notes}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-xs px-2 py-1 rounded-md bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 font-medium">
                        {s.category}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={s.status || 'active'} />
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400 capitalize">{s.cycle}</td>
                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400 tabular-nums">{s.next_charge_date || '—'}</td>
                    <td className="px-6 py-4 text-right text-sm font-medium tabular-nums">{fmt(s.price, s.currency || currency)}</td>
                    <td className="px-6 py-4 text-right text-sm text-slate-600 dark:text-slate-400 tabular-nums">
                      {fmt(toMonthly(s), s.currency || currency)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          remove(s.id);
                        }}
                        className="text-slate-400 hover:text-red-600 transition"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
