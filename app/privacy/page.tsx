import type { Metadata } from 'next';
import LegalLayout from '@/components/LegalLayout';

export const metadata: Metadata = {
  title: 'Privacy Policy — SubTrack',
  description: 'How SubTrack collects, uses, retains, and deletes your data.',
};

const EFFECTIVE_DATE = '13 July 2026';

export default function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy" effectiveDate={EFFECTIVE_DATE}>
      <h2>1. Who we are</h2>
      <p>
        SubTrack (&quot;we&quot;, &quot;us&quot;) provides a subscription-tracking service. For
        any privacy question or to exercise your rights, contact{' '}
        <a href="mailto:support@subtrack.app">support@subtrack.app</a>.
      </p>

      <h2>2. Data we collect</h2>
      <ul>
        <li><strong>Account data:</strong> your email address, managed by our authentication provider (Supabase). Passwords are hashed by Supabase Auth; we never see them.</li>
        <li><strong>Subscription data:</strong> the subscriptions you add — name, price, billing cycle, category, dates, and any notes you enter.</li>
        <li><strong>Billing data:</strong> if you upgrade, your Stripe customer and subscription identifiers. Card details are handled entirely by Stripe; we never see or store them.</li>
        <li><strong>Operational data:</strong> request logs, IP address, and timestamps used for security, rate limiting, and debugging.</li>
      </ul>

      <h2>3. How we use it</h2>
      <p>
        To authenticate you, store and analyze your subscriptions, send the renewal reminders you
        opt into, operate billing, secure the Service against abuse, and comply with law. We do
        not sell your personal data and do not use it for third-party advertising.
      </p>

      <h2>4. Legal bases (GDPR/UK GDPR)</h2>
      <p>
        We process account, subscription, and billing data to perform our contract with you;
        operational and security data under our legitimate interest in running a secure service.
      </p>

      <h2>5. Subprocessors</h2>
      <p>
        We share the minimum data necessary with <strong>Supabase</strong> (authentication and
        database), <strong>Stripe</strong> (payments), and our <strong>hosting provider</strong>.
        Each processes data on our behalf under its own security commitments.
      </p>

      <h2>6. Data isolation and security</h2>
      <p>
        Your rows are protected by database row-level security, so one account can never read
        another&apos;s data. We use TLS in transit, scoped API keys held only on the server, and
        least-privilege access. No system is perfectly secure, but we work to keep your data safe
        and will notify affected users of a material breach as required by law.
      </p>

      <h2>7. Retention and your rights</h2>
      <p>
        We keep your data while your account is active. From the <a href="/account">Account</a>{' '}
        page you can <strong>export</strong> all of your data as JSON and <strong>permanently
        delete</strong> your account and its data at any time. Depending on where you live you may
        also have rights to access, correct, or restrict processing, and to lodge a complaint with
        your data-protection authority. We will not discriminate against you for exercising these
        rights.
      </p>

      <h2>8. Cookies</h2>
      <p>
        We use only strictly necessary cookies to keep you signed in. We do not use advertising or
        cross-site tracking cookies, so we do not show a consent banner for them.
      </p>

      <h2>9. Changes</h2>
      <p>
        We may update this policy; we will post the new effective date here and, for material
        changes, notify account holders by email.
      </p>
    </LegalLayout>
  );
}
