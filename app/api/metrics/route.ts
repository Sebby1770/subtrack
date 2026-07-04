import { NextRequest, NextResponse } from 'next/server';
import { metricsPrometheus, metricsSnapshot } from '@/lib/metrics';

// Operational counters for this replica: JSON by default (consumed by the
// /status page), Prometheus text with ?format=prometheus for scrapers.
// Contains no user data — only process-level counters.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (new URL(req.url).searchParams.get('format') === 'prometheus') {
    return new NextResponse(metricsPrometheus(), {
      headers: { 'Content-Type': 'text/plain; version=0.0.4', 'Cache-Control': 'no-store' },
    });
  }
  return NextResponse.json(metricsSnapshot(), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
