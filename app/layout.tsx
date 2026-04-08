import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'SubTrack — Take control of your subscriptions',
  description: 'Track, analyze, and optimize your recurring subscriptions in one place.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
