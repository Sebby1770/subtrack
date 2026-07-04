import Stripe from 'stripe';

// Construct the Stripe client lazily.
//
// Building it at module load runs during `next build` (which evaluates the API
// route modules to collect metadata). At build time STRIPE_SECRET_KEY isn't
// available, so `new Stripe(undefined)` throws:
//   "Neither apiKey nor config.authenticator provided".
// Deferring construction to the first actual API call (i.e. at request time,
// where the env var is present) keeps the build green.

let client: Stripe | null = null;

function getStripe(): Stripe {
  if (!client) {
    const apiKey = process.env.STRIPE_SECRET_KEY;
    if (!apiKey) {
      throw new Error('STRIPE_SECRET_KEY is not set');
    }
    client = new Stripe(apiKey, {
      apiVersion: '2025-02-24.acacia',
      typescript: true,
    });
  }
  return client;
}

// A thin lazy proxy so existing `stripe.customers.create(...)` call sites keep
// working unchanged while construction stays deferred until first use.
export const stripe = new Proxy({} as Stripe, {
  get(_target, prop) {
    const instance = getStripe();
    const value = instance[prop as keyof Stripe];
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});
