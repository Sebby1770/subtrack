import { createClient } from '@/lib/supabase/server';

// Server-Sent Events: a live "upcoming renewals" feed. This is the push /
// long-polling counterpart to the REST endpoints — the browser opens one
// connection and the server streams updates over it. (Short-polling clients can
// instead hit /api/subscriptions on an interval.)
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response('Unauthorized', { status: 401 });

  const { data } = await supabase
    .from('subscriptions')
    .select('name, next_charge_date')
    .eq('user_id', user.id);
  const subs = data ?? [];

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: string, payload: unknown) =>
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`),
        );

      send('snapshot', { count: subs.length });

      let ticks = 0;
      const timer = setInterval(() => {
        ticks += 1;
        const upcoming = subs
          .map((s) => ({
            name: s.name,
            daysUntil: s.next_charge_date
              ? Math.ceil((new Date(s.next_charge_date).getTime() - Date.now()) / 86_400_000)
              : null,
          }))
          .filter((u) => u.daysUntil !== null && u.daysUntil <= 7);
        send('renewals', { tick: ticks, upcoming });
        if (ticks >= 12) {
          clearInterval(timer);
          controller.close();
        }
      }, 5_000);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
