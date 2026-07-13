import type { Metadata } from 'next';
import LegalLayout from '@/components/LegalLayout';

export const metadata: Metadata = {
  title: 'Refund Policy — SubTrack',
  description: 'SubTrack billing, cancellation, and refund terms.',
};

const EFFECTIVE_DATE = '13 July 2026';

export default function RefundsPage() {
  return (
    <LegalLayout title="Refund Policy" effectiveDate={EFFECTIVE_DATE}>
      <h2>Free tier</h2>
      <p>
        SubTrack has a free tier so you can evaluate the product before paying. There is nothing to
        refund on the free tier.
      </p>

      <h2>Cancellation</h2>
      <p>
        You can cancel your Pro subscription at any time from the billing portal (Manage
        subscription in the app). Cancellation stops future renewals; your Pro access continues
        until the end of the period you have already paid for, and you are not charged again.
      </p>

      <h2>Refunds</h2>
      <p>
        Because a free tier is available and subscriptions can be cancelled anytime, paid fees are
        generally non-refundable except where required by law or by the consumer-protection rules
        of your jurisdiction. If you were charged in error, were double-charged, or believe your
        situation warrants a refund, email us within 14 days at{' '}
        <a href="mailto:support@subtrack.app">support@subtrack.app</a> and we will review it in
        good faith.
      </p>

      <h2>Chargebacks</h2>
      <p>
        Please contact us before opening a chargeback — we can almost always resolve billing issues
        faster directly.
      </p>
    </LegalLayout>
  );
}
