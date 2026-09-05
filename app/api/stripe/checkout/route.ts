import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { createClient, createServiceClient } from '@/lib/supabase/server';

export async function POST() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    // Get or create a Stripe customer for this Supabase user.
    const { data: profile } = await supabase
      .from('profiles')
      .select('is_pro, stripe_customer_id')
      .eq('id', user.id)
      .single();

    if (profile?.is_pro) {
      return NextResponse.json({ error: 'Your account already has Pro access.' }, { status: 409 });
    }

    let customerId = profile?.stripe_customer_id;

    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email!,
        metadata: { supabase_user_id: user.id },
      });
      customerId = customer.id;

      // Profile billing/entitlement fields are intentionally not writable by a
      // browser-authenticated client. This server-only route uses service role.
      const { error: updateError } = await createServiceClient()
        .from('profiles')
        .update({ stripe_customer_id: customerId })
        .eq('id', user.id);

      if (updateError) {
        console.error('Failed to save customer id:', updateError);
        // Non-fatal: checkout can still proceed. Webhook will link via metadata.
      }
    }

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      line_items: [{ price: process.env.STRIPE_PRO_PRICE_ID!, quantity: 1 }],
      success_url: `${process.env.NEXT_PUBLIC_SITE_URL}/dashboard?upgraded=true`,
      cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL}/dashboard`,
      metadata: { supabase_user_id: user.id },
      // Attach metadata to the subscription too so subscription.updated
      // events can be reconciled even if stripe_subscription_id is missing.
      subscription_data: {
        metadata: { supabase_user_id: user.id },
      },
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error('Checkout error:', err);
    return NextResponse.json(
      { error: 'Could not start checkout. Please try again.' },
      { status: 500 }
    );
  }
}
