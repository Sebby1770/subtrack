import Link from 'next/link';

// Shared footer with the legal + status links a paid SaaS is expected to
// surface. Server component so the links are in the static HTML for crawlers.
export default function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 mt-16">
      <div className="max-w-6xl mx-auto px-6 md:px-10 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500">
        <p>© {new Date().getFullYear()} SubTrack. All rights reserved.</p>
        <nav className="flex items-center gap-5">
          <Link href="/terms" className="hover:text-slate-900">Terms</Link>
          <Link href="/privacy" className="hover:text-slate-900">Privacy</Link>
          <Link href="/refunds" className="hover:text-slate-900">Refunds</Link>
          <Link href="/status" className="hover:text-slate-900">Status</Link>
        </nav>
      </div>
    </footer>
  );
}
