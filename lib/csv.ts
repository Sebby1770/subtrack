import { Cycle, SubStatus, Subscription } from './utils';

export const CSV_COLUMNS = [
  'name',
  'price',
  'cycle',
  'category',
  'next_charge_date',
  'last_used_date',
  'status',
  'notes',
] as const;

export type CsvColumn = (typeof CSV_COLUMNS)[number];

export type ParsedSubscription = {
  name: string;
  price: number;
  cycle: Cycle;
  category: string;
  next_charge_date: string | null;
  last_used_date: string | null;
  status: SubStatus;
  notes: string;
};

export type CsvParseError = { line: number; message: string };

export type CsvParseResult = {
  ok: ParsedSubscription[];
  errors: CsvParseError[];
};

const CYCLES: Cycle[] = ['weekly', 'monthly', 'yearly'];
const STATUSES: SubStatus[] = ['active', 'paused', 'canceled'];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const csvEscape = (value: string | number | null | undefined): string => {
  const s = value == null ? '' : String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
};

const parseCsv = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, '');

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cur);
      cur = '';
    } else if (ch === '\n') {
      row.push(cur);
      rows.push(row);
      row = [];
      cur = '';
    } else if (ch !== '\r') {
      cur += ch;
    }
  }

  if (cur.length || row.length) {
    row.push(cur);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
};

const asDate = (raw: string): string | null | 'invalid' => {
  const v = raw.trim();
  if (!v) return null;
  return ISO_DATE.test(v) ? v : 'invalid';
};

const parsePrice = (raw: string): number => {
  const cleaned = raw.trim().replace(/^\$/, '').replace(/,/g, '');
  if (!cleaned) return NaN;
  return Number(cleaned);
};

export const subscriptionsToCsv = (
  subs: Array<
    Pick<Subscription, 'name' | 'price' | 'cycle'> &
      Partial<Pick<Subscription, 'category' | 'next_charge_date' | 'last_used_date' | 'status' | 'notes'>>
  >
): string => {
  const header = CSV_COLUMNS.join(',');
  const lines = subs.map((s) =>
    [
      csvEscape(s.name),
      csvEscape(s.price),
      csvEscape(s.cycle),
      csvEscape(s.category ?? 'Other'),
      csvEscape(s.next_charge_date ?? ''),
      csvEscape(s.last_used_date ?? ''),
      csvEscape(s.status ?? 'active'),
      csvEscape(s.notes ?? ''),
    ].join(',')
  );
  return [header, ...lines].join('\n') + (lines.length ? '\n' : '');
};

export const parseSubscriptionsCsv = (text: string): CsvParseResult => {
  const table = parseCsv(text);
  const ok: ParsedSubscription[] = [];
  const errors: CsvParseError[] = [];
  if (table.length === 0) return { ok, errors };

  const first = table[0].map((c) => c.trim().toLowerCase());
  const hasHeader = first.includes('name') && first.includes('price');
  const index: Partial<Record<CsvColumn, number>> = {};
  let dataStart = 0;

  if (hasHeader) {
    first.forEach((col, i) => {
      if ((CSV_COLUMNS as readonly string[]).includes(col)) index[col as CsvColumn] = i;
    });
    dataStart = 1;
  } else {
    CSV_COLUMNS.forEach((col, i) => {
      index[col] = i;
    });
  }

  const cell = (row: string[], col: CsvColumn): string => {
    const i = index[col];
    if (i == null || i >= row.length) return '';
    return row[i] ?? '';
  };

  for (let r = dataStart; r < table.length; r += 1) {
    const line = r + 1;
    const row = table[r];
    const name = cell(row, 'name').trim();
    if (!name) {
      errors.push({ line, message: 'Missing name' });
      continue;
    }

    const price = parsePrice(cell(row, 'price'));
    if (!Number.isFinite(price) || price < 0) {
      errors.push({ line, message: `Invalid price "${cell(row, 'price')}"` });
      continue;
    }

    const cycleRaw = cell(row, 'cycle').trim().toLowerCase() as Cycle;
    if (!CYCLES.includes(cycleRaw)) {
      errors.push({ line, message: `Invalid cycle "${cell(row, 'cycle')}"` });
      continue;
    }

    const statusRaw = (cell(row, 'status').trim().toLowerCase() || 'active') as SubStatus;
    if (!STATUSES.includes(statusRaw)) {
      errors.push({ line, message: `Invalid status "${cell(row, 'status')}"` });
      continue;
    }

    const next = asDate(cell(row, 'next_charge_date'));
    if (next === 'invalid') {
      errors.push({ line, message: `Invalid next_charge_date "${cell(row, 'next_charge_date')}"` });
      continue;
    }
    const last = asDate(cell(row, 'last_used_date'));
    if (last === 'invalid') {
      errors.push({ line, message: `Invalid last_used_date "${cell(row, 'last_used_date')}"` });
      continue;
    }

    ok.push({
      name,
      price,
      cycle: cycleRaw,
      category: cell(row, 'category').trim() || 'Other',
      next_charge_date: next,
      last_used_date: last,
      status: statusRaw,
      notes: cell(row, 'notes').trim(),
    });
  }

  return { ok, errors };
};
