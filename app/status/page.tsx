import type { Metadata } from 'next';
import StatusClient from '@/components/StatusClient';

export const metadata: Metadata = {
  title: 'SubTrack — System status',
  description: 'Live availability, latency and throughput for the SubTrack API.',
};

// Public system-status page — no auth required (it exposes only process-level
// counters, never user data).
export default function StatusPage() {
  return <StatusClient />;
}
