import { nextOccurrence, utcTodayISO } from './forecast';
import { autoCategorize, type Cycle, type SubStatus } from './utils';

export const SUBSCRIPTION_LIMITS = {
  name: 120,
  category: 60,
  notes: 2_000,
  price: 99_999_999.99,
} as const;

export type SubscriptionWrite = {
  name: string;
  price: number;
  cycle: Cycle;
  category: string;
  next_charge_date: string | null;
  last_used_date: string | null;
  status: SubStatus;
  notes: string | null;
};

export type SubscriptionPatch = Partial<SubscriptionWrite>;

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

const CYCLES = new Set<Cycle>(['weekly', 'monthly', 'yearly']);
const STATUSES = new Set<SubStatus>(['active', 'paused', 'canceled']);
const FIELDS = new Set<keyof SubscriptionWrite>([
  'name',
  'price',
  'cycle',
  'category',
  'next_charge_date',
  'last_used_date',
  'status',
  'notes',
]);
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

class InputError extends Error {}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const has = (body: Record<string, unknown>, field: keyof SubscriptionWrite): boolean =>
  Object.prototype.hasOwnProperty.call(body, field);

const parseText = (value: unknown, label: string, max: number): string => {
  if (typeof value !== 'string') throw new InputError(`${label} must be text.`);
  const normalized = value.trim();
  if (!normalized) throw new InputError(`${label} is required.`);
  if (normalized.length > max) throw new InputError(`${label} must be ${max} characters or fewer.`);
  return normalized;
};

const parsePrice = (value: unknown): number => {
  if (typeof value !== 'number' && typeof value !== 'string') {
    throw new InputError('Price must be a number.');
  }
  if (typeof value === 'string' && !/^(?:\d+|\d*\.\d{1,2})$/.test(value.trim())) {
    throw new InputError('Price must be a valid amount with at most two decimal places.');
  }
  const parsed = typeof value === 'number' ? value : Number(value.trim());
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > SUBSCRIPTION_LIMITS.price) {
    throw new InputError(`Price must be between 0 and ${SUBSCRIPTION_LIMITS.price}.`);
  }
  if (Math.abs(parsed * 100 - Math.round(parsed * 100)) > 1e-7) {
    throw new InputError('Price can have at most two decimal places.');
  }
  return parsed;
};

const parseCycle = (value: unknown): Cycle => {
  if (typeof value !== 'string' || !CYCLES.has(value as Cycle)) {
    throw new InputError('Billing cycle must be weekly, monthly, or yearly.');
  }
  return value as Cycle;
};

const parseStatus = (value: unknown): SubStatus => {
  if (typeof value !== 'string' || !STATUSES.has(value as SubStatus)) {
    throw new InputError('Status must be active, paused, or canceled.');
  }
  return value as SubStatus;
};

const parseDate = (value: unknown, label: string): string | null => {
  if (value === null || value === '') return null;
  if (typeof value !== 'string') throw new InputError(`${label} must be an ISO date.`);
  const match = ISO_DATE.exec(value);
  if (!match) throw new InputError(`${label} must use YYYY-MM-DD.`);

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const candidate = new Date(Date.UTC(year, month - 1, day));
  if (
    candidate.getUTCFullYear() !== year ||
    candidate.getUTCMonth() !== month - 1 ||
    candidate.getUTCDate() !== day
  ) {
    throw new InputError(`${label} is not a valid calendar date.`);
  }
  return value;
};

const parseNotes = (value: unknown): string | null => {
  if (value === null || value === '') return null;
  if (typeof value !== 'string') throw new InputError('Notes must be text.');
  const normalized = value.trim();
  if (!normalized) return null;
  if (normalized.length > SUBSCRIPTION_LIMITS.notes) {
    throw new InputError(`Notes must be ${SUBSCRIPTION_LIMITS.notes} characters or fewer.`);
  }
  return normalized;
};

const validateBody = (input: unknown, partial: boolean): ValidationResult<SubscriptionWrite | SubscriptionPatch> => {
  if (!isRecord(input)) return { ok: false, error: 'Request body must be a JSON object.' };

  const unknownFields = Object.keys(input).filter((field) => !FIELDS.has(field as keyof SubscriptionWrite));
  if (unknownFields.length > 0) {
    return { ok: false, error: `Unexpected field${unknownFields.length === 1 ? '' : 's'}: ${unknownFields.join(', ')}.` };
  }
  if (partial && Object.keys(input).length === 0) {
    return { ok: false, error: 'Provide at least one field to update.' };
  }

  try {
    if (!partial) {
      for (const field of ['name', 'price', 'cycle'] as const) {
        if (!has(input, field)) throw new InputError(`${field === 'cycle' ? 'Billing cycle' : field[0].toUpperCase() + field.slice(1)} is required.`);
      }
    }

    const value: SubscriptionPatch = {};
    if (has(input, 'name')) value.name = parseText(input.name, 'Name', SUBSCRIPTION_LIMITS.name);
    if (has(input, 'price')) value.price = parsePrice(input.price);
    if (has(input, 'cycle')) value.cycle = parseCycle(input.cycle);
    if (has(input, 'category')) {
      value.category = input.category === '' || input.category === null
        ? 'Other'
        : parseText(input.category, 'Category', SUBSCRIPTION_LIMITS.category);
    }
    if (has(input, 'next_charge_date')) {
      value.next_charge_date = parseDate(input.next_charge_date, 'Next charge date');
    }
    if (has(input, 'last_used_date')) {
      value.last_used_date = parseDate(input.last_used_date, 'Last used date');
      if (value.last_used_date && value.last_used_date > utcTodayISO()) {
        throw new InputError('Last used date cannot be in the future.');
      }
    }
    if (has(input, 'status')) value.status = parseStatus(input.status);
    if (has(input, 'notes')) value.notes = parseNotes(input.notes);

    if (partial) return { ok: true, value };

    const name = value.name!;
    const cycle = value.cycle!;
    return {
      ok: true,
      value: {
        name,
        price: value.price!,
        cycle,
        category: value.category ?? autoCategorize(name),
        next_charge_date: has(input, 'next_charge_date')
          ? value.next_charge_date ?? null
          : nextOccurrence(utcTodayISO(), cycle),
        last_used_date: value.last_used_date ?? null,
        status: value.status ?? 'active',
        notes: value.notes ?? null,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof InputError ? error.message : 'Invalid subscription data.',
    };
  }
};

export const validateSubscriptionCreate = (input: unknown): ValidationResult<SubscriptionWrite> =>
  validateBody(input, false) as ValidationResult<SubscriptionWrite>;

export const validateSubscriptionPatch = (input: unknown): ValidationResult<SubscriptionPatch> =>
  validateBody(input, true) as ValidationResult<SubscriptionPatch>;
