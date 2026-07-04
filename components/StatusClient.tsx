'use client';

// Public system-status dashboard. Probes the API from the browser every few
// seconds and renders availability (liveness/readiness), latency measured
// client-side, and this replica's throughput/error/cache counters from
// /api/metrics. The ops concepts made visible: availability, QPS, throughput,
// error logging, caching, rate limiting.
import { useCallback, useEffect, useState } from 'react';
import { Activity, Database, Gauge, RefreshCw, Shield, Zap } from 'lucide-react';
import AnimatedContent from '@/components/AnimatedContent';

interface Metrics {
  requests: number;
  errors: number;
  rateLimited: number;
  cacheHits: number;
  cacheMisses: number;
  cacheHitRatio: number;
  uptimeSec: number;
  routes: Record<string, number>;
}

interface Probe {
  ok: boolean | null; // null = probing
  ms: number | null;
  detail?: string;
}

const POLL_MS = 5000;

function fmtUptime(sec: number): string {
  if (sec < 90) return `${sec}s`;
  if (sec < 5400) return `${Math.round(sec / 60)}m`;
  if (sec < 129600) return `${(sec / 3600).toFixed(1)}h`;
  return `${(sec / 86400).toFixed(1)}d`;
}

async function probe(path: string): Promise<Probe> {
  const start = performance.now();
  try {
    const res = await fetch(path, { cache: 'no-store' });
    return { ok: res.ok, ms: Math.round(performance.now() - start) };
  } catch (err) {
    return {
      ok: false,
      ms: null,
      detail: err instanceof Error ? err.message : 'network error',
    };
  }
}

export default function StatusClient() {
  const [health, setHealth] = useState<Probe>({ ok: null, ms: null });
  const [ready, setReady] = useState<Probe>({ ok: null, ms: null });
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [qps, setQps] = useState<number | null>(null);
  const [lastChecked, setLastChecked] = useState<string>('');

  const refresh = useCallback(async () => {
    const [h, r] = await Promise.all([probe('/api/health'), probe('/api/ready')]);
    setHealth(h);
    setReady(r);
    try {
      const res = await fetch('/api/metrics', { cache: 'no-store' });
      const next: Metrics = await res.json();
      // QPS from the counter delta between polls (this replica).
      setMetrics((prev) => {
        if (prev) setQps(Math.max(0, (next.requests - prev.requests) / (POLL_MS / 1000)));
        return next;
      });
    } catch {
      setMetrics(null);
    }
    setLastChecked(new Date().toLocaleTimeString());
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const allUp = health.ok === true && ready.ok === true;
  const anyDown = health.ok === false || ready.ok === false;

  return (
    <div className="min-h-screen max-w-4xl mx-auto px-6 py-12">
      <AnimatedContent distance={40} duration={0.7}>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="display text-3xl font-medium text-slate-900">System status</h1>
            <p className="text-sm text-slate-500 mt-1">
              Probed live from your browser every {POLL_MS / 1000}s
              {lastChecked && ` · last checked ${lastChecked}`}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-2 text-sm font-medium px-4 py-1.5 rounded-full border ${
              allUp
                ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                : anyDown
                  ? 'text-red-700 bg-red-50 border-red-200'
                  : 'text-slate-600 bg-slate-50 border-slate-200'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                allUp ? 'bg-emerald-500' : anyDown ? 'bg-red-500' : 'bg-slate-400'
              }`}
            />
            {allUp ? 'All systems operational' : anyDown ? 'Degraded' : 'Checking…'}
          </span>
        </div>
      </AnimatedContent>

      <div className="grid sm:grid-cols-2 gap-5 mt-8">
        <AnimatedContent distance={40} duration={0.6} delay={0.1}>
          <ProbeCard
            icon={<Activity size={16} />}
            title="API liveness"
            sub="GET /api/health"
            probe={health}
          />
        </AnimatedContent>
        <AnimatedContent distance={40} duration={0.6} delay={0.18}>
          <ProbeCard
            icon={<Database size={16} />}
            title="Database readiness"
            sub="GET /api/ready — round-trips Supabase"
            probe={ready}
          />
        </AnimatedContent>
      </div>

      <AnimatedContent distance={40} duration={0.7} delay={0.26}>
        <div className="card p-6 mt-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-semibold text-slate-900">This replica</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Counters from /api/metrics (Prometheus text at ?format=prometheus)
              </p>
            </div>
            <RefreshCw size={16} className="text-slate-400" />
          </div>
          {metrics ? (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-5">
              <Stat icon={<Gauge size={14} />} label="Requests (QPS)" value={qps === null ? '—' : qps.toFixed(2)} sub={`${metrics.requests.toLocaleString()} total`} />
              <Stat icon={<Zap size={14} />} label="Cache hit ratio" value={`${Math.round(metrics.cacheHitRatio * 100)}%`} sub={`${metrics.cacheHits} hits / ${metrics.cacheMisses} misses`} />
              <Stat icon={<Shield size={14} />} label="Rate limited" value={String(metrics.rateLimited)} sub="429 responses" />
              <Stat icon={<Activity size={14} />} label="Errors" value={String(metrics.errors)} sub="unhandled (5xx)" />
              <Stat icon={<RefreshCw size={14} />} label="Uptime" value={fmtUptime(metrics.uptimeSec)} sub="since deploy" />
              <Stat icon={<Database size={14} />} label="Routes served" value={String(Object.keys(metrics.routes).length)} sub="distinct endpoints" />
            </div>
          ) : (
            <p className="text-sm text-slate-500">Metrics unavailable.</p>
          )}
        </div>
      </AnimatedContent>

      <AnimatedContent distance={30} duration={0.6} delay={0.34}>
        <p className="text-xs text-slate-400 mt-6 leading-relaxed">
          Latency is measured from your browser, so it includes your network. Counters are
          per-replica and reset on deploy. This page exposes no user data.
        </p>
      </AnimatedContent>
    </div>
  );
}

function ProbeCard({
  icon,
  title,
  sub,
  probe,
}: {
  icon: React.ReactNode;
  title: string;
  sub: string;
  probe: Probe;
}) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600">
            {icon}
          </div>
          <div>
            <div className="font-medium text-sm text-slate-900">{title}</div>
            <div className="text-xs text-slate-500">{sub}</div>
          </div>
        </div>
        <div className="text-right">
          <div
            className={`text-sm font-semibold ${
              probe.ok === null
                ? 'text-slate-400'
                : probe.ok
                  ? 'text-emerald-600'
                  : 'text-red-600'
            }`}
          >
            {probe.ok === null ? 'probing…' : probe.ok ? 'up' : 'down'}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {probe.ms !== null ? `${probe.ms} ms` : probe.detail ?? ''}
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
        {icon}
        {label}
      </div>
      <div className="display text-2xl font-medium mt-1 tabular-nums text-slate-900">{value}</div>
      <div className="text-xs text-slate-500 mt-0.5">{sub}</div>
    </div>
  );
}
