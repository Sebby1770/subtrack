import type { HTMLAttributes } from 'react';

type BrandMarkProps = HTMLAttributes<HTMLSpanElement> & {
  size?: 'sm' | 'md';
};

const SIZE_CLASSES = {
  sm: 'h-8 w-8 rounded-lg',
  md: 'h-10 w-10 rounded-xl',
};

/** A renewal loop plus the amber "cue" dot at the heart of the RecurCue name. */
export function BrandMark({ size = 'sm', className = '', ...props }: BrandMarkProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center bg-slate-900 text-white shadow-sm ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      <svg viewBox="0 0 32 32" className="h-[62%] w-[62%]" fill="none">
        <path
          d="M8.25 11.5A9 9 0 0 1 23.1 8.9L25 11M25 6.8V11h-4.2"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M23.75 20.5A9 9 0 0 1 8.9 23.1L7 21M7 25.2V21h4.2"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="22.1" cy="17.1" r="2.25" className="fill-amber-400" />
      </svg>
    </span>
  );
}

export function BrandLockup({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`} aria-label="RecurCue">
      <BrandMark />
      <span className="display text-xl font-medium">RecurCue</span>
    </span>
  );
}
