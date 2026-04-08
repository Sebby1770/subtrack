'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Trash2 } from 'lucide-react';
import { Subscription, toMonthly, fmt, CATEGORY_COLORS } from '@/lib/utils';

export default function SubsClient({ initialSubs }: { initialSubs: Subscription[] }) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [subs, setSubs] = useState(initialSubs);

  const filtered = subs.filter((s) => s.name.toLowerCase().includes(search.toLowerCase()));

  const remove = async (id: string) => {
    if (!confirm('Delete this subscription?')) return;
    setSubs(subs.filter((s) => s.id !== id));
    await fetch(`/api/subscriptions/${id}`, { method: 'DELETE' });
    router.refresh();
  };

  if (initialSubs.length === 0) {
    return (
      <div className="card p-12 text-center">
        <p className="text-slate-500">No subscriptions yet. Add your first one to get started.</p>
      </div>
    );
  }

  return (
    <div className="card overflow-hidden">
      <div className="p-5 border-b border-slate-100 flex items-center gap-3">
        <Search size={16} className="text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search subscriptions..."
          className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-slate-400"
        />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="text-xs uppercase tracking-wider text-slate-500 border-b border-slate-100">
              <th className="text-left font-medium px-6 py-3">Service</th>
              <th className="text-left font-medium px-6 py-3">Category</th>
              <th className="text-left font-medium px-6 py-3">Cycle</th>
              <th className="text-right font-medium px-6 py-3">Price</th>
              <th className="text-right font-medium px-6 py-3">Monthly</th>
              <th className="px-6 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((s) => (
              <tr key={s.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-semibold text-white"
                      style={{ background: CATEGORY_COLORS[s.category] || '#cbd5e1' }}
                    >
                      {s.name[0]}
                    </div>
                    <span className="font-medium text-sm">{s.name}</span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className="text-xs px-2 py-1 rounded-md bg-slate-100 text-slate-700 font-medium">{s.category}</span>
                </td>
                <td className="px-6 py-4 text-sm text-slate-600 capitalize">{s.cycle}</td>
                <td className="px-6 py-4 text-right text-sm font-medium tabular-nums">{fmt(s.price)}</td>
                <td className="px-6 py-4 text-right text-sm text-slate-600 tabular-nums">{fmt(toMonthly(s))}</td>
                <td className="px-6 py-4 text-right">
                  <button onClick={() => remove(s.id)} className="text-slate-400 hover:text-red-600 transition">
                    <Trash2 size={15} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
