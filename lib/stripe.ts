import Stripe from 'stripe';

// Dummy key keeps `next build` from crashing when Stripe env is absent (demo mode).
const key = process.env.STRIPE_SECRET_KEY || 'sk_test_dummy_build_placeholder';

export const stripe = new Stripe(key, {
  // Pin a typed-escape so tsc stays green across stripe package versions.
  apiVersion: '2024-06-20' as Stripe.LatestApiVersion,
  typescript: true,
});
