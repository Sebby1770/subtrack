'use client';

// Spend forecast, fetched through the typed RPC endpoint (POST /api/rpc,
// method subscriptions.forecast — the JSON twin of proto/subtrack.proto).
// The projection itself is the OLS model in lib/forecast.ts, so what you see
// here is the real forecasting engine, not a hardcoded guess.
import { useEffect, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import { fmt } from '@/lib/utils';

interface ForecastPoint {
  month: string;
  projected: number;
}

export default function ForecastCard() {
  const [points, setPoints] = useState<ForecastPoint[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/rpc', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ method: 'subscriptions.forecast' }),
        });
        if (!res.ok) throw new Error(`RPC failed (${res.status})`);
        const data = await res.json();
        if (!cancelled) setPoints(data.result ?? []);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'RPC error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <TrendingUp size={16} className="text-slate-600" />
          <h3 className="font-semibold text-slate-900">Spend forecast</h3>
        </div>
        <span
          className="text-[11px] font-medium text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full"
          title="Fetched via the typed RPC endpoint (subscriptions.forecast)"
        >
          via /api/rpc
        </span>
      </div>
      <p className="text-xs text-slate-500 mb-4">
        Next 6 months, projected by least-squares regression on your current spend
      </p>
      {error && <p className="text-sm text-red-600 py-4">Forecast unavailable: {error}</p>}
      {!error && points === null && <p className="text-sm text-slate-500 py-4">Projecting…</p>}
      {!error && points !== null && points.length === 0 && (
        <p className="text-sm text-slate-500 py-4">Not enough data to project yet.</p>
      )}
      {!error && points !== null && points.length > 0 && (
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={points}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
            <YAxis stroke="#94a3b8" fontSize={12} domain={['auto', 'auto']} />
            <Tooltip
              contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
              formatter={(v: number) => fmt(v)}
            />
            <Line
              type="monotone"
              dataKey="projected"
              stroke="#0ea5e9"
              strokeWidth={2.5}
              strokeDasharray="6 4"
              dot={{ fill: '#0ea5e9', r: 4 }}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
