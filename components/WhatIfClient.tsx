'use client';

import { useMemo } from 'react';
import { cancelUnusedSavings, cashflowByMonth, duplicateNames } from '@/lib/forecast';
import { Subscription, daysSince, fmt, isActiveSub, toMonthly } from '@/lib/utils';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export default function WhatIfClient({ subs }: { subs: Subscription[] }) {
  const year = new Date().getUTCFullYear();
  const unusedSave = cancelUnusedSavings(subs);
  const dupeGroups = useMemo(() => duplicateNames(subs), [subs]);
  const unused = subs.filter((s) => isActiveSub(s) && daysSince(s.last_used_date) > 30);
  const months = useMemo(() => cashflowByMonth(subs, year), [subs, year]);
  const yearTotal = months.reduce((a, n) => a + n, 0);
  const maxMonth = Math.max(...months, 0);
  const dupeSubCount = dupeGroups.reduce((n, g) => n + g.length, 0);

  if (subs.length === 0) {
    return (
      <div className="card p-12 text-center">
        <h3 className="display text-2xl font-medium mb-2">Nothing to model yet</h3>
        <p className="text-slate-500">Add a subscription to see unused savings, duplicates, and cashflow.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="card p-5">
          <div className="text-xs font-medium text-slate-500">Cancel unused</div>
          <div className={`display text-3xl font-medium mt-2 tabular-nums ${unusedSave > 0 ? 'text-amber-600' : ''}`}>
            {fmt(unusedSave)}
          </div>
          <div className="text-xs mt-1 text-slate-500">
            MRR of {unused.length} active sub{unused.length === 1 ? '' : 's'} idle 30+ days
          </div>
        </div>
        <div className="card p-5">
          <div className="text-xs font-medium text-slate-500">Duplicate names</div>
          <div className={`display text-3xl font-medium mt-2 tabular-nums ${dupeGroups.length > 0 ? 'text-amber-600' : ''}`}>
            {dupeGroups.length}
          </div>
          <div className="text-xs mt-1 text-slate-500">
            {dupeGroups.length
              ? `${dupeSubCount} subscription${dupeSubCount === 1 ? '' : 's'} share a name`
              : 'no case-insensitive name collisions'}
          </div>
        </div>
      </div>

      {(unused.length > 0 || dupeGroups.length > 0) && (
        <div className="grid lg:grid-cols-2 gap-5">
          {unused.length > 0 && (
            <div className="card p-6">
              <h3 className="font-semibold text-slate-900">Idle 30+ days</h3>
              <p className="text-xs text-slate-500 mt-0.5 mb-4">Cancel these to recover the MRR above</p>
              <div className="space-y-1">
                {unused.map((s) => (
                  <div key={s.id} className="flex items-center justify-between py-3 border-b border-slate-100 last:border-0">
                    <div>
                      <div className="font-medium text-sm text-slate-900">{s.name}</div>
                      <div className="text-xs text-slate-500">
                        last used {daysSince(s.last_used_date)} days ago
                      </div>
                    </div>
                    <div className="font-semibold text-sm tabular-nums">{fmt(toMonthly(s))}/mo</div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {dupeGroups.length > 0 && (
            <div className="card p-6">
              <h3 className="font-semibold text-slate-900">Matching names</h3>
              <p className="text-xs text-slate-500 mt-0.5 mb-4">Compared lowercase, any status</p>
              <div className="space-y-4">
                {dupeGroups.map((group) => (
                  <div key={group[0].name.toLowerCase()}>
                    <div className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-1">
                      {group[0].name.toLowerCase()}
                    </div>
                    {group.map((s) => (
                      <div key={s.id} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                        <div className="text-sm text-slate-900">
                          {s.name}
                          <span className="text-xs text-slate-500 ml-2 capitalize">{s.status ?? 'active'}</span>
                        </div>
                        <div className="text-sm tabular-nums text-slate-600">
                          {fmt(s.price)} / {s.cycle}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="card p-6 overflow-x-auto">
        <div className="flex items-end justify-between gap-4 mb-5">
          <div>
            <h3 className="font-semibold text-slate-900">Cashflow {year}</h3>
            <p className="text-xs text-slate-500 mt-0.5">UTC calendar months · active charges only</p>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-500">Year total</div>
            <div className="display text-2xl font-medium tabular-nums">{fmt(yearTotal)}</div>
          </div>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wider text-slate-400">
              <th className="font-medium pb-3 pr-4">Month</th>
              <th className="font-medium pb-3 pr-4 text-right">Charges</th>
              <th className="font-medium pb-3 w-[40%]" />
            </tr>
          </thead>
          <tbody>
            {months.map((amt, i) => (
              <tr key={MONTHS[i]} className="border-t border-slate-100">
                <td className="py-3 pr-4 text-slate-900">{MONTHS[i]}</td>
                <td className="py-3 pr-4 text-right tabular-nums font-medium">{fmt(amt)}</td>
                <td className="py-3">
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-slate-900"
                      style={{ width: maxMonth > 0 ? `${(amt / maxMonth) * 100}%` : '0%' }}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-slate-200">
              <td className="pt-3 pr-4 font-semibold text-slate-900">Year total</td>
              <td className="pt-3 pr-4 text-right tabular-nums font-semibold">{fmt(yearTotal)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
