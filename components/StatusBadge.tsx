import type { SubStatus } from '@/lib/utils';

const STYLES: Record<SubStatus, string> = {
  active: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  paused: 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
  cancelled: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
};

export default function StatusBadge({ status }: { status: SubStatus }) {
  return (
    <span className={`text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-md ${STYLES[status]}`}>
      {status}
    </span>
  );
}
