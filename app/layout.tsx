import './globals.css';
import type { Metadata } from 'next';

const TITLE = 'RecurCue — Every renewal, right on cue';
const DESCRIPTION =
  'See every recurring charge, plan upcoming renewals, and find subscriptions worth cancelling.';

export const metadata: Metadata = {
  title: {
    default: TITLE,
    template: '%s · RecurCue',
  },
  description: DESCRIPTION,
  applicationName: 'RecurCue',
  keywords: ['subscription tracker', 'renewal reminders', 'recurring payments', 'spending tracker'],
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    siteName: 'RecurCue',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: TITLE,
    description: DESCRIPTION,
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
