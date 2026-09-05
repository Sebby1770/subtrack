'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Download,
  FileWarning,
  Pencil,
  PauseCircle,
  PlayCircle,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import AddModal from './AddModal';
import { mrr, upcomingCharges, utcTodayISO } from '@/lib/forecast';
import { CATEGORY_COLORS, fmt, type Subscription, type SubStatus, toMonthly } from '@/lib/utils';
import { parseSubscriptionsCsv, type ParsedSubscription, subscriptionsToCsv } from '@/lib/csv';

type StatusFilter = 'all' | SubStatus;
type SortOption = 'renewal' | 'monthly-desc' | 'name' | 'newest';
type Notice = { tone: 'success' | 'error'; message: string };

const STATUS_STYLES: Record<SubStatus, string> = {
  active: 'bg-emerald-50 text-emerald-800 ring-emerald-600/10',
  paused: 'bg-amber-50 text-amber-800 ring-amber-600/10',
  canceled: 'bg-slate-100 text-slate-600 ring-slate-500/10',
};

const statusOf = (subscription: Subscription): SubStatus => subscription.status ?? 'active';
const monthlyPrice = (subscription: Subscription): number =>
  toMonthly({ price: subscription.price, cycle: subscription.cycle, status: 'active' });

const formatDate = (iso: string): string =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

const effectiveRenewal = (subscription: Subscription): string | null =>
  upcomingCharges([subscription], 370)[0]?.date ?? null;

export default function SubsClient({ initialSubs }: { initialSubs: Subscription[] }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sort, setSort] = useState<SortOption>('renewal');
  const [editing, setEditing] = useState<Subscription | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [preview, setPreview] = useState<ParsedSubscription[] | null>(null);
  const [parseErrors, setParseErrors] = useState<{ line: number; message: string }[]>([]);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const counts = useMemo(() => ({
    all: initialSubs.length,
    active: initialSubs.filter((subscription) => statusOf(subscription) === 'active').length,
    paused: initialSubs.filter((subscription) => statusOf(subscription) === 'paused').length,
    canceled: initialSubs.filter((subscription) => statusOf(subscription) === 'canceled').length,
  }), [initialSubs]);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return initialSubs
      .filter((subscription) => statusFilter === 'all' || statusOf(subscription) === statusFilter)
      .filter((subscription) => {
        if (!query) return true;
        return [subscription.name, subscription.category ?? '', subscription.notes ?? '']
          .some((value) => value.toLocaleLowerCase().includes(query));
      })
      .sort((a, b) => {
        if (sort === 'name') return a.name.localeCompare(b.name);
        if (sort === 'newest') return b.created_at.localeCompare(a.created_at);
        if (sort === 'monthly-desc') return monthlyPrice(b) - monthlyPrice(a) || a.name.localeCompare(b.name);
        const aDate = effectiveRenewal(a) ?? '9999-12-31';
        const bDate = effectiveRenewal(b) ?? '9999-12-31';
        return aDate.localeCompare(bDate) || a.name.localeCompare(b.name);
      });
  }, [initialSubs, search, sort, statusFilter]);

  const missingSchedule = initialSubs.filter(
    (subscription) => statusOf(subscription) === 'active' && !subscription.next_charge_date
  ).length;

  const update = async (id: string, patch: Partial<Subscription>, successMessage: string) => {
    setBusyId(id);
    setNotice(null);
    try {
      const response = await fetch(`/api/subscriptions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const body = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) {
        setNotice({ tone: 'error', message: body?.error ?? 'Could not update the subscription.' });
        return;
      }
      setNotice({ tone: 'success', message: successMessage });
      router.refresh();
    } catch {
      setNotice({ tone: 'error', message: 'Could not reach RecurCue. Check your connection and try again.' });
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (subscription: Subscription) => {
    if (!window.confirm(`Delete ${subscription.name}? This cannot be undone.`)) return;
    setBusyId(subscription.id);
    setNotice(null);
    try {
      const response = await fetch(`/api/subscriptions/${subscription.id}`, { method: 'DELETE' });
      const body = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) {
        setNotice({ tone: 'error', message: body?.error ?? 'Could not delete the subscription.' });
        return;
      }
      setNotice({ tone: 'success', message: `${subscription.name} was deleted.` });
      router.refresh();
    } catch {
      setNotice({ tone: 'error', message: 'Could not reach RecurCue. Check your connection and try again.' });
    } finally {
      setBusyId(null);
    }
  };

  const exportCsv = () => {
    const csv = subscriptionsToCsv(initialSubs);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `recurcue-subscriptions-${utcTodayISO()}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const onPickFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 2_000_000) {
      setNotice({ tone: 'error', message: 'That CSV is over the 2 MB import limit.' });
      return;
    }
    const text = await file.text();
    const { ok, errors } = parseSubscriptionsCsv(text);
    setPreview(ok);
    setParseErrors(errors);
    setNotice(null);
  };

  const importRows = async () => {
    if (!preview?.length) return;
    setImporting(true);
    setNotice(null);

    let nextIndex = 0;
    let created = 0;
    const failed: string[] = [];
    const worker = async () => {
      while (nextIndex < preview.length) {
        const row = preview[nextIndex];
        nextIndex += 1;
        try {
          const response = await fetch('/api/subscriptions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(row),
          });
          if (response.ok) {
            created += 1;
          } else {
            const body = await response.json().catch(() => null) as { error?: string } | null;
            failed.push(`${row.name}: ${body?.error ?? 'failed'}`);
          }
        } catch {
          failed.push(`${row.name}: network error`);
        }
      }
    };

    await Promise.all(Array.from({ length: Math.min(4, preview.length) }, worker));
    setImporting(false);
    if (created > 0) router.refresh();
    setNotice({
      tone: failed.length ? 'error' : 'success',
      message: failed.length
        ? `Imported ${created} of ${preview.length}. ${failed.slice(0, 3).join(' · ')}`
        : `Imported ${created} subscription${created === 1 ? '' : 's'}.`,
    });
    setPreview(null);
    setParseErrors([]);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard label="Active spend" value={fmt(mrr(initialSubs))} detail="per month" />
        <SummaryCard label="Tracked" value={String(initialSubs.length)} detail="subscriptions" />
        <SummaryCard label="Paused" value={String(counts.paused)} detail="excluded from spend" />
        <SummaryCard
          label="Missing renewal"
          value={String(missingSchedule)}
          detail={missingSchedule ? 'active schedules to fix' : 'all active schedules ready'}
          warn={missingSchedule > 0}
        />
      </div>

      <div className="card p-4 sm:p-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={exportCsv} className="btn-secondary" disabled={initialSubs.length === 0}>
              <Download size={16} /> Export CSV
            </button>
            <button type="button" onClick={() => fileRef.current?.click()} className="btn-secondary">
              <Upload size={16} /> Import CSV
            </button>
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={onPickFile} />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label className="relative min-w-0 sm:w-64">
              <span className="sr-only">Search subscriptions</span>
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, category, notes…"
                className="field pl-9"
              />
            </label>
            <label>
              <span className="sr-only">Sort subscriptions</span>
              <select value={sort} onChange={(event) => setSort(event.target.value as SortOption)} className="field sm:w-44">
                <option value="renewal">Next renewal</option>
                <option value="monthly-desc">Highest monthly</option>
                <option value="name">Name A–Z</option>
                <option value="newest">Recently added</option>
              </select>
            </label>
          </div>
        </div>

        <div className="mt-4 flex gap-2 overflow-x-auto border-t border-slate-100 pt-4" aria-label="Filter by status">
          {(['all', 'active', 'paused', 'canceled'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setStatusFilter(option)}
              aria-pressed={statusFilter === option}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium capitalize transition ${
                statusFilter === option
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {option} <span className="ml-1 opacity-70">{counts[option]}</span>
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-5 py-3 text-sm ${
            notice.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {notice.message}
        </div>
      )}

      {preview && (
        <ImportPreview
          rows={preview}
          errors={parseErrors}
          importing={importing}
          onCancel={() => {
            setPreview(null);
            setParseErrors([]);
          }}
          onImport={importRows}
        />
      )}

      {initialSubs.length === 0 && !preview ? (
        <div className="card p-12 text-center">
          <h2 className="display text-2xl font-medium text-slate-900">Build your subscription picture</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-500">
            Use “Add subscription” above or import a CSV. Renewal dates unlock calendar and cashflow forecasts.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-10 text-center">
          <Search className="mx-auto text-slate-300" size={24} />
          <p className="mt-3 text-sm font-medium text-slate-700">No subscriptions match these filters.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
            }}
            className="mt-2 text-sm text-slate-500 underline underline-offset-4 hover:text-slate-900"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <caption className="sr-only">Your tracked subscriptions</caption>
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-3 text-left font-medium">Service</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-left font-medium">Billing</th>
                  <th className="px-4 py-3 text-left font-medium">Next charge</th>
                  <th className="px-4 py-3 text-right font-medium">Monthly</th>
                  <th className="px-6 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((subscription) => {
                  const status = statusOf(subscription);
                  const renewal = effectiveRenewal(subscription);
                  const busy = busyId === subscription.id;
                  return (
                    <tr key={subscription.id} className="border-b border-slate-50 transition last:border-0 hover:bg-slate-50/60">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl text-xs font-semibold text-white shadow-sm"
                            style={{ background: CATEGORY_COLORS[subscription.category] || '#64748b' }}
                          >
                            {subscription.name.slice(0, 1).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="max-w-[280px] truncate text-sm font-semibold text-slate-900">{subscription.name}</div>
                            <div className="mt-0.5 flex max-w-[300px] items-center gap-1.5 truncate text-xs text-slate-500">
                              <span>{subscription.category || 'Other'}</span>
                              {subscription.notes && <><span>·</span><span className="truncate">{subscription.notes}</span></>}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ring-1 ring-inset ${STATUS_STYLES[status]}`}>
                          {status}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="text-sm font-medium tabular-nums text-slate-800">{fmt(subscription.price)}</div>
                        <div className="text-xs capitalize text-slate-500">{subscription.cycle}</div>
                      </td>
                      <td className="px-4 py-4">
                        {renewal ? (
                          <>
                            <div className="text-sm text-slate-800">{formatDate(renewal)}</div>
                            {subscription.last_used_date && (
                              <div className="mt-0.5 text-xs text-slate-500">Used {formatDate(subscription.last_used_date)}</div>
                            )}
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs text-amber-700">
                            <FileWarning size={14} /> {status === 'active' ? 'Date needed' : 'Not scheduled'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-right text-sm font-semibold tabular-nums text-slate-900">
                        {fmt(monthlyPrice(subscription))}
                      </td>
                      <td className="px-6 py-4">
                        <div className={`flex justify-end gap-1 ${busy ? 'pointer-events-none opacity-40' : ''}`} aria-busy={busy}>
                          {status === 'active' && (
                            <ActionButton
                              label={`Mark ${subscription.name} used today`}
                              onClick={() => update(subscription.id, { last_used_date: utcTodayISO() }, `${subscription.name} marked used today.`)}
                            >
                              <CheckCircle2 size={16} />
                            </ActionButton>
                          )}
                          <ActionButton
                            label={status === 'active' ? `Pause ${subscription.name}` : `Resume ${subscription.name}`}
                            onClick={() => update(
                              subscription.id,
                              { status: status === 'active' ? 'paused' : 'active' },
                              `${subscription.name} ${status === 'active' ? 'paused' : 'resumed'}.`
                            )}
                          >
                            {status === 'active' ? <PauseCircle size={16} /> : <PlayCircle size={16} />}
                          </ActionButton>
                          <ActionButton label={`Edit ${subscription.name}`} onClick={() => setEditing(subscription)}>
                            <Pencil size={16} />
                          </ActionButton>
                          <ActionButton label={`Delete ${subscription.name}`} danger onClick={() => remove(subscription)}>
                            <Trash2 size={16} />
                          </ActionButton>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editing && (
        <AddModal
          key={editing.id}
          subscription={editing}
          onClose={() => setEditing(null)}
          onSaved={(saved) => setNotice({ tone: 'success', message: `${saved.name} was updated.` })}
        />
      )}
    </div>
  );
}

function SummaryCard({ label, value, detail, warn = false }: { label: string; value: string; detail: string; warn?: boolean }) {
  return (
    <div className="card p-4 sm:p-5">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={`display mt-1 text-2xl font-medium tabular-nums sm:text-3xl ${warn ? 'text-amber-600' : 'text-slate-900'}`}>{value}</div>
      <div className="mt-0.5 text-xs text-slate-500">{detail}</div>
    </div>
  );
}

function ActionButton({
  label,
  danger = false,
  onClick,
  children,
}: {
  label: string;
  danger?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`icon-button ${danger ? 'hover:!bg-red-50 hover:!text-red-600' : ''}`}
    >
      {children}
    </button>
  );
}

function ImportPreview({
  rows,
  errors,
  importing,
  onCancel,
  onImport,
}: {
  rows: ParsedSubscription[];
  errors: { line: number; message: string }[];
  importing: boolean;
  onCancel: () => void;
  onImport: () => void;
}) {
  return (
    <div className="card space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900">Import preview</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {rows.length} valid row{rows.length !== 1 ? 's' : ''}{errors.length ? ` · ${errors.length} skipped` : ''}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="btn-secondary" disabled={importing}>Cancel</button>
          <button type="button" disabled={!rows.length || importing} onClick={onImport} className="btn-primary">
            {importing ? 'Importing…' : `Import ${rows.length}`}
          </button>
        </div>
      </div>
      {errors.length > 0 && (
        <ul className="space-y-0.5 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {errors.slice(0, 8).map((error) => <li key={`${error.line}-${error.message}`}>Line {error.line}: {error.message}</li>)}
          {errors.length > 8 && <li>…and {errors.length - 8} more errors</li>}
        </ul>
      )}
      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs uppercase tracking-wider text-slate-500">
                <th className="py-2 text-left font-medium">Name</th>
                <th className="py-2 text-left font-medium">Cycle</th>
                <th className="py-2 text-right font-medium">Price</th>
                <th className="py-2 pl-4 text-left font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 12).map((row, index) => (
                <tr key={`${row.name}-${index}`} className="border-b border-slate-50">
                  <td className="py-2">{row.name}</td>
                  <td className="py-2 capitalize text-slate-600">{row.cycle}</td>
                  <td className="py-2 text-right tabular-nums">{fmt(row.price)}</td>
                  <td className="py-2 pl-4 capitalize">{row.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > 12 && <p className="mt-2 text-xs text-slate-500">+{rows.length - 12} more</p>}
        </div>
      )}
    </div>
  );
}
