import Link from 'next/link';
import { CreditCard } from 'lucide-react';
import SiteFooter from './SiteFooter';

// Wrapper for the Terms / Privacy / Refunds pages: consistent header, a
// readable prose column, effective date, and the shared footer.
export default function LegalLayout({
  title,
  effectiveDate,
  children,
}: {
  title: string;
  effectiveDate: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col">
      <nav className="px-6 md:px-10 py-5 flex items-center justify-between border-b border-slate-200">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-slate-900 rounded-lg flex items-center justify-center">
            <CreditCard size={16} className="text-white" />
          </div>
          <span className="display text-xl font-medium">SubTrack</span>
        </Link>
        <Link href="/" className="text-sm text-slate-500 hover:text-slate-900">
          ← Back to home
        </Link>
      </nav>

      <main className="flex-1 max-w-3xl mx-auto px-6 md:px-10 py-12 w-full">
        <h1 className="display text-4xl font-medium text-slate-900">{title}</h1>
        <p className="text-sm text-slate-500 mt-2">Effective date: {effectiveDate}</p>
        <p className="text-sm text-slate-500 mt-1">
          This is a practical starting point, not legal advice — have a lawyer in your
          jurisdiction review it before public paid launch.
        </p>
        <div className="legal-prose mt-8 space-y-5 text-slate-700 leading-relaxed">
          {children}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
