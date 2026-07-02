import { NextResponse } from 'next/server';

// Liveness probe — no dependencies, always cheap. Used by load balancers and
// Kubernetes to decide whether the process is alive.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    uptimeSec: Math.round(process.uptime()),
    ts: new Date().toISOString(),
  });
}
