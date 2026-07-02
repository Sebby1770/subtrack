// Request-body validation with zod. Every API mutation validates its input
// here, so route handlers can trust their data and return precise 400s.
import { z } from 'zod';

export const cycleSchema = z.enum(['weekly', 'monthly', 'yearly']);

export const createSubscriptionSchema = z.object({
  name: z.string().trim().min(1, 'name is required').max(100),
  // Accepts "9.99" strings from forms and coerces to a positive number.
  price: z.coerce.number().positive('price must be positive').max(1_000_000),
  cycle: cycleSchema,
  notes: z.string().max(1000).optional(),
});

export const updateSubscriptionSchema = createSubscriptionSchema.partial();

export type CreateSubscriptionInput = z.infer<typeof createSubscriptionSchema>;
export type UpdateSubscriptionInput = z.infer<typeof updateSubscriptionSchema>;

/** Flatten zod issues into a compact `field: message` map for API responses. */
export function formatZodError(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    out[issue.path.join('.') || '_'] = issue.message;
  }
  return out;
}
