import type { Metadata } from 'next';
import LegalLayout from '@/components/LegalLayout';

export const metadata: Metadata = {
  title: 'Terms of Service — SubTrack',
  description: 'The terms governing your use of SubTrack.',
};

const EFFECTIVE_DATE = '13 July 2026';

export default function TermsPage() {
  return (
    <LegalLayout title="Terms of Service" effectiveDate={EFFECTIVE_DATE}>
      <h2>1. Agreement</h2>
      <p>
        By creating an account or using SubTrack (the &quot;Service&quot;) you agree to these
        Terms of Service. If you use the Service on behalf of an organization, you represent
        that you are authorized to bind it.
      </p>

      <h2>2. The Service</h2>
      <p>
        SubTrack helps you record and analyze your recurring subscriptions. Insights,
        forecasts, and alerts are informational and provided on a best-effort basis; they are
        not financial advice, and you are responsible for your own subscription and cancellation
        decisions.
      </p>

      <h2>3. Your account</h2>
      <p>
        You are responsible for safeguarding your login credentials and for all activity under
        your account. Notify us promptly of any unauthorized use. You must be at least 16 years
        old to use the Service.
      </p>

      <h2>4. Acceptable use</h2>
      <ul>
        <li>Do not attempt to access other users&apos; data or breach the Service&apos;s security.</li>
        <li>Do not scrape, overload, or abuse the API, or evade rate limits and plan quotas.</li>
        <li>Do not use the Service for any unlawful purpose or to upload unlawful content.</li>
      </ul>

      <h2>5. Plans, billing, and renewals</h2>
      <p>
        SubTrack offers a free tier and a paid Pro plan billed through Stripe. Paid plans are
        charged in advance and renew automatically until cancelled. You can cancel anytime from
        the billing portal; access continues until the end of the paid period. We may change
        pricing with at least 30 days&apos; notice before your next renewal. Refunds are governed
        by our <a href="/refunds">Refund Policy</a>.
      </p>

      <h2>6. No warranty</h2>
      <p>
        THE SERVICE IS PROVIDED &quot;AS IS&quot; AND &quot;AS AVAILABLE&quot; WITHOUT WARRANTIES
        OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY, FITNESS FOR A PARTICULAR
        PURPOSE, AND NON-INFRINGEMENT. We do not warrant that insights or forecasts are accurate
        or that the Service will be uninterrupted or error-free.
      </p>

      <h2>7. Limitation of liability</h2>
      <p>
        TO THE MAXIMUM EXTENT PERMITTED BY LAW, SUBTRACK WILL NOT BE LIABLE FOR ANY INDIRECT,
        INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR FOR LOST PROFITS, REVENUE, OR
        DATA. OUR TOTAL LIABILITY FOR ANY CLAIM ARISING FROM THE SERVICE IS LIMITED TO THE
        AMOUNTS YOU PAID US IN THE 12 MONTHS BEFORE THE EVENT GIVING RISE TO THE CLAIM.
      </p>

      <h2>8. Termination</h2>
      <p>
        We may suspend or terminate access that we reasonably believe violates these Terms or
        poses a security risk. You may stop using the Service and delete your account at any time
        from the Account page.
      </p>

      <h2>9. Changes and contact</h2>
      <p>
        We may update these Terms; material changes will be posted here with a new effective date
        and, where appropriate, emailed to account holders. [Insert your governing law and
        venue.] Questions? Contact <a href="mailto:support@subtrack.app">support@subtrack.app</a>.
      </p>
    </LegalLayout>
  );
}
