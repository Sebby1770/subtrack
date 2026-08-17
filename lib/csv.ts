import {
  Cycle,
  SubStatus,
  Subscription,
  autoCategorize,
  defaultNextCharge,
  normalizeSubscription,
} from './utils';

const HEADERS = [
  'name',
  'price',
  'cycle',
  'category',
  'status',
  'next_charge_date',
  'last_used_date',
  'notes',
  'url',
  'currency',
] as const;

export type CsvRow = {
  name: string;
  price: number;
  cycle: Cycle;
  category?: string;
  status?: SubStatus;
  next_charge_date?: string | null;
  last_used_date?: string | null;
  notes?: string | null;
  url?: string | null;
  currency?: string;
};

function escapeCsv(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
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
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

export function serializeSubscriptions(subs: Subscription[]): string {
  const lines = [HEADERS.join(',')];
  subs.forEach((s) => {
    const row = [
      s.name,
      String(s.price),
      s.cycle,
      s.category || 'Other',
      s.status || 'active',
      s.next_charge_date || '',
      s.last_used_date || '',
      s.notes || '',
      s.url || '',
      s.currency || 'USD',
    ];
    lines.push(row.map((v) => escapeCsv(String(v))).join(','));
  });
  return lines.join('\n');
}

const CYCLES: Cycle[] = ['weekly', 'monthly', 'yearly'];
const STATUSES: SubStatus[] = ['active', 'paused', 'cancelled'];

export function parseSubscriptions(csv: string): CsvRow[] {
  const text = csv.replace(/^\uFEFF/, '').trim();
  if (!text) return [];
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const headerCells = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const hasHeader = headerCells.includes('name') && headerCells.includes('price');
  const start = hasHeader ? 1 : 0;
  const index = (key: string, fallback: number) => {
    const i = headerCells.indexOf(key);
    return hasHeader && i >= 0 ? i : fallback;
  };

  const rows: CsvRow[] = [];
  for (let i = start; i < lines.length; i++) {
    const cells = parseCsvLine(lines[i]);
    const name = (cells[index('name', 0)] || '').trim();
    const price = parseFloat(cells[index('price', 1)] || '');
    const cycleRaw = (cells[index('cycle', 2)] || 'monthly').trim().toLowerCase();
    if (!name || Number.isNaN(price)) continue;
    const cycle: Cycle = CYCLES.includes(cycleRaw as Cycle) ? (cycleRaw as Cycle) : 'monthly';
    const statusRaw = (cells[index('status', 4)] || 'active').trim().toLowerCase();
    const status: SubStatus = STATUSES.includes(statusRaw as SubStatus) ? (statusRaw as SubStatus) : 'active';
    const category = (cells[index('category', 3)] || '').trim() || autoCategorize(name);
    const next = (cells[index('next_charge_date', 5)] || '').trim() || defaultNextCharge(cycle);
    const last = (cells[index('last_used_date', 6)] || '').trim() || null;
    const notes = (cells[index('notes', 7)] || '').trim() || null;
    const url = (cells[index('url', 8)] || '').trim() || null;
    const currency = (cells[index('currency', 9)] || 'USD').trim() || 'USD';
    rows.push({
      name,
      price,
      cycle,
      category,
      status,
      next_charge_date: next,
      last_used_date: last,
      notes,
      url,
      currency,
    });
  }
  return rows;
}

export function csvRowsToSubscriptions(rows: CsvRow[], userId = 'import'): Subscription[] {
  return rows.map((row, i) =>
    normalizeSubscription({
      id: `import-${Date.now()}-${i}`,
      user_id: userId,
      name: row.name,
      price: row.price,
      cycle: row.cycle,
      category: row.category,
      status: row.status,
      next_charge_date: row.next_charge_date ?? null,
      last_used_date: row.last_used_date ?? null,
      notes: row.notes ?? null,
      url: row.url ?? null,
      currency: row.currency,
    })
  );
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
