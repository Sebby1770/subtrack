import './globals.css';
import type { Metadata } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://subtrack.app';
const TITLE = 'SubTrack — Stop paying for subscriptions you forgot about';
const DESCRIPTION =
  'See every recurring charge in one place, get reminded before renewals, and let AI tell you exactly what to cancel. Free to start.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    template: '%s · SubTrack',
  },
  description: DESCRIPTION,
  applicationName: 'SubTrack',
  keywords: [
    'subscription tracker',
    'recurring payments',
    'cancel subscriptions',
    'spending tracker',
    'budget app',
  ],
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: SITE_URL,
    siteName: 'SubTrack',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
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
