import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { createServiceClient } from '@/lib/supabase/server';
import type Stripe from 'stripe';

// Stripe requires the raw body for signature verification, and the
// signature-verifying crypto needs Node APIs — not Edge.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const body = await req.text();
  const sig = req.headers.get('stripe-signature');

  if (!sig) {
    return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message);
    return NextResponse.json({ error: `Webhook error: ${err.message}` }, { status: 400 });
  }

  const supabase = createServiceClient();

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.supabase_user_id;
        if (!userId) break;

        const { error } = await supabase
          .from('profiles')
          .update({
            is_pro: true,
            stripe_subscription_id: session.subscription as string,
          })
          .eq('id', userId);

        if (error) throw error;
        break;
      }

      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription;
        const isActive = sub.status === 'active' || sub.status === 'trialing';

        const { error } = await supabase
          .from('profiles')
          .update({ is_pro: isActive })
          .eq('stripe_subscription_id', sub.id);

        if (error) throw error;
        break;
      }

      case 'invoice.payment_failed': {
        // Renewal charge failed — revoke Pro until they fix their card.
        // Stripe will also send subscription.updated with status=past_due,
        // but handling this directly is faster and more explicit.
        const invoice = event.data.object as Stripe.Invoice;
        const subId = invoice.subscription as string | null;
        if (!subId) break;

        const { error } = await supabase
          .from('profiles')
          .update({ is_pro: false })
          .eq('stripe_subscription_id', subId);

        if (error) throw error;
        break;
      }
    }
  } catch (err: any) {
    // Return 500 so Stripe retries delivery. If we returned 200, the
    // event would be lost and the user's Pro status would be stuck.
    console.error(`Webhook handler failed for ${event.type}:`, err);
    return NextResponse.json({ error: 'Handler failed' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
