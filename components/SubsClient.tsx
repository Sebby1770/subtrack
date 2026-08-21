'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Search, Trash2, Upload } from 'lucide-react';
import { Subscription, toMonthly, fmt, CATEGORY_COLORS } from '@/lib/utils';
import { parseSubscriptionsCsv, ParsedSubscription, subscriptionsToCsv } from '@/lib/csv';

export default function SubsClient({ initialSubs }: { initialSubs: Subscription[] }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [subs, setSubs] = useState(initialSubs);
  const [preview, setPreview] = useState<ParsedSubscription[] | null>(null);
  const [parseErrors, setParseErrors] = useState<{ line: number; message: string }[]>([]);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setSubs(initialSubs);
  }, [initialSubs]);

  const filtered = subs.filter((s) => s.name.toLowerCase().includes(search.toLowerCase()));

  const remove = async (id: string) => {
    if (!confirm('Delete this subscription?')) return;
    setSubs(subs.filter((s) => s.id !== id));
    await fetch(`/api/subscriptions/${id}`, { method: 'DELETE' });
    router.refresh();
  };

  const exportCsv = () => {
    const csv = subscriptionsToCsv(subs);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `subtrack-subscriptions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onPickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const { ok, errors } = parseSubscriptionsCsv(text);
    setPreview(ok);
    setParseErrors(errors);
    setNotice(null);
  };

  const importRows = async () => {
    if (!preview?.length) return;
    setImporting(true);
    const created: Subscription[] = [];
    const failed: string[] = [];
    for (const row of preview) {
      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(row),
      });
      if (res.ok) {
        created.push(await res.json());
      } else {
        const body = await res.json().catch(() => ({ error: 'Failed' }));
        failed.push(`${row.name}: ${body.error || res.statusText}`);
      }
    }
    setImporting(false);
    if (created.length) {
      setSubs((prev) => [...created, ...prev]);
      router.refresh();
    }
    setNotice(
      failed.length
        ? `Imported ${created.length} of ${preview.length}. ${failed.slice(0, 3).join(' ')}`
        : `Imported ${created.length} subscription${created.length === 1 ? '' : 's'}.`
    );
    setPreview(null);
    setParseErrors([]);
  };

  const statusStyle: Record<string, string> = {
    active: 'bg-emerald-50 text-emerald-800',
    paused: 'bg-amber-50 text-amber-800',
    canceled: 'bg-slate-100 text-slate-600',
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={exportCsv} className="btn-primary">
          <Download size={16} /> Export CSV
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="text-sm font-medium px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 transition inline-flex items-center gap-2"
        >
          <Upload size={16} /> Import CSV
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={onPickFile}
        />
      </div>

      {notice && (
        <div className="card px-5 py-3 text-sm text-slate-600">{notice}</div>
      )}

      {preview && (
        <div className="card p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold text-slate-900">Import preview</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {preview.length} valid row{preview.length !== 1 ? 's' : ''}
                {parseErrors.length ? ` · ${parseErrors.length} skipped` : ''}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setPreview(null);
                  setParseErrors([]);
                }}
                className="text-sm font-medium px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!preview.length || importing}
                onClick={importRows}
                className="btn-primary"
              >
                {importing ? 'Importing...' : `Import ${preview.length}`}
              </button>
            </div>
          </div>
          {parseErrors.length > 0 && (
            <ul className="text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2 space-y-0.5">
              {parseErrors.slice(0, 8).map((err) => (
                <li key={`${err.line}-${err.message}`}>
                  Line {err.line}: {err.message}
                </li>
              ))}
            </ul>
          )}
          {preview.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs uppercase tracking-wider text-slate-500 border-b border-slate-100">
                    <th className="text-left font-medium py-2">Name</th>
                    <th className="text-left font-medium py-2">Cycle</th>
                    <th className="text-right font-medium py-2">Price</th>
                    <th className="text-left font-medium py-2 pl-4">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.slice(0, 12).map((row, i) => (
                    <tr key={`${row.name}-${i}`} className="border-b border-slate-50">
                      <td className="py-2">{row.name}</td>
                      <td className="py-2 capitalize text-slate-600">{row.cycle}</td>
                      <td className="py-2 text-right tabular-nums">{fmt(row.price)}</td>
                      <td className="py-2 pl-4 capitalize">{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {preview.length > 12 && (
                <p className="text-xs text-slate-500 mt-2">+{preview.length - 12} more</p>
              )}
            </div>
          )}
        </div>
      )}

      {subs.length === 0 && !preview ? (
        <div className="card p-12 text-center">
          <p className="text-slate-500">No subscriptions yet. Add one or import a CSV to get started.</p>
        </div>
      ) : (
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
                  <th className="text-left font-medium px-6 py-3">Status</th>
                  <th className="text-right font-medium px-6 py-3">Price</th>
                  <th className="text-right font-medium px-6 py-3">Monthly</th>
                  <th className="px-6 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => {
                  const status = s.status ?? 'active';
                  return (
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
                      <td className="px-6 py-4">
                        <span className={`text-xs px-2 py-1 rounded-md font-medium capitalize ${statusStyle[status] || statusStyle.active}`}>
                          {status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right text-sm font-medium tabular-nums">{fmt(s.price)}</td>
                      <td className="px-6 py-4 text-right text-sm text-slate-600 tabular-nums">{fmt(toMonthly(s))}</td>
                      <td className="px-6 py-4 text-right">
                        <button onClick={() => remove(s.id)} className="text-slate-400 hover:text-red-600 transition">
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
