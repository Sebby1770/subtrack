'use client';

// A live "renewals radar" fed by the /api/stream Server-Sent Events endpoint.
// If the stream can't connect (or the browser lacks EventSource) it degrades
// to short-polling /api/subscriptions — and tells you which transport is
// active, so the SSE-vs-polling trade-off is visible right in the product.
import { useEffect, useRef, useState } from 'react';
import { Radio } from 'lucide-react';

interface Upcoming {
  name: string;
  daysUntil: number | null;
}

type Transport = 'connecting' | 'sse' | 'polling';

export default function LiveRenewals() {
  const [upcoming, setUpcoming] = useState<Upcoming[]>([]);
  const [transport, setTransport] = useState<Transport>('connecting');
  const [tick, setTick] = useState(0);
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let source: EventSource | null = null;
    let cancelled = false;

    const startPolling = () => {
      if (cancelled || pollTimer.current) return;
      setTransport('polling');
      const poll = async () => {
        try {
          const res = await fetch('/api/subscriptions', { cache: 'no-store' });
          if (!res.ok) return;
          const subs: { name: string; next_charge_date: string | null }[] = await res.json();
          setUpcoming(
            subs
              .map((s) => ({
                name: s.name,
                daysUntil: s.next_charge_date
                  ? Math.ceil(
                      (new Date(s.next_charge_date).getTime() - Date.now()) / 86_400_000,
                    )
                  : null,
              }))
              .filter((u) => u.daysUntil !== null && u.daysUntil <= 7),
          );
          setTick((t) => t + 1);
        } catch {
          // keep polling; transient network errors are fine
        }
      };
      poll();
      pollTimer.current = setInterval(poll, 15_000);
    };

    if (typeof EventSource === 'undefined') {
      startPolling();
    } else {
      source = new EventSource('/api/stream');
      source.addEventListener('open', () => setTransport('sse'));
      source.addEventListener('renewals', (e) => {
        try {
          const data = JSON.parse((e as MessageEvent).data);
          setUpcoming(data.upcoming ?? []);
          setTick((t) => t + 1);
        } catch {
          // skip malformed frame
        }
      });
      source.addEventListener('error', () => {
        // EventSource auto-reconnects; only fall back if it never opened.
        if (source?.readyState === EventSource.CLOSED) {
          source.close();
          startPolling();
        }
      });
    }

    return () => {
      cancelled = true;
      source?.close();
      if (pollTimer.current) clearInterval(pollTimer.current);
    };
  }, []);

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-slate-900">Renewals radar</h3>
          <p className="text-xs text-slate-500 mt-0.5">Charging in the next 7 days</p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full border ${
            transport === 'sse'
              ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
              : transport === 'polling'
                ? 'text-amber-700 bg-amber-50 border-amber-200'
                : 'text-slate-500 bg-slate-50 border-slate-200'
          }`}
          title="Transport: Server-Sent Events with a short-polling fallback"
        >
          <Radio size={11} />
          {transport === 'sse' ? 'live · SSE' : transport === 'polling' ? 'polling' : 'connecting…'}
        </span>
      </div>
      {upcoming.length === 0 ? (
        <p className="text-sm text-slate-500 py-2">
          Nothing charging this week{tick > 0 ? ' — you’re clear.' : '…'}
        </p>
      ) : (
        <div className="space-y-1">
          {upcoming.map((u) => (
            <div
              key={u.name}
              className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0"
            >
              <span className="text-sm font-medium text-slate-900">{u.name}</span>
              <span
                className={`text-xs font-medium tabular-nums ${
                  (u.daysUntil ?? 99) <= 2 ? 'text-red-600' : 'text-slate-500'
                }`}
              >
                {u.daysUntil === 0 ? 'today' : `in ${u.daysUntil}d`}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
