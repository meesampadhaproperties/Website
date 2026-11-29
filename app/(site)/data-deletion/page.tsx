import type { Metadata } from 'next'
import Link from 'next/link'
import { PRIVACY_POLICY_UPDATED, SITE_BRAND, SITE_CONTACT, siteTitle } from '@/lib/site-config'
import { ContactLine, LegalPage } from '@/components/site/LegalPage'

export const metadata: Metadata = {
  title: siteTitle('Delete your data'),
  alternates: { canonical: '/data-deletion' },
  robots: { index: false, follow: true }, // compliance page for Meta; no search value
  description: `How to ask ${SITE_BRAND || 'us'} to delete your personal information from Meta Lead Ads, WhatsApp, and CRM records.`,
}

// Public data-deletion instructions. Also the "User data deletion URL" for the Meta app.
export default function DataDeletionPage() {
  return (
    <LegalPage title="Delete your data" updated={PRIVACY_POLICY_UPDATED}>
      <p>
        You can ask {SITE_BRAND || 'us'} to delete the personal information we hold about you, including data collected
        from Facebook or Instagram Lead Ads, WhatsApp Business conversations, and website enquiry forms.
      </p>

      <section>
        <h2>How to request deletion</h2>
        <ol>
          <li>Contact us at <ContactLine />.</li>
          <li>Mention &quot;Delete my data&quot; along with the phone number (and email address, if any) you used so we can locate your records.</li>
          <li>We will remove your personal data from our CRM systems within <strong>30 days</strong> and send you confirmation once completed.</li>
        </ol>
      </section>

      <section>
        <h2>Removing Facebook app permissions (for Page admins)</h2>
        <p>
          If you are a Facebook Page administrator who connected a Page via Facebook Login, you can also revoke our
          app&apos;s access at any time from your Facebook account under{' '}
          <strong>Settings &amp; Privacy → Settings → Business Integrations</strong> (select our app and click{' '}
          <strong>Remove</strong>), then email us to clear stored Page connection metadata.
        </p>
      </section>

      <section>
        <h2>What gets deleted</h2>
        <p>
          Your name, phone number, email address, Meta Lead Ad responses, WhatsApp message logs, website enquiries, and
          internal sales notes/follow-ups. We retain only records strictly required by applicable law (such as completed
          property transaction or accounting documents).
        </p>
      </section>

      <p>
        Office address: {SITE_CONTACT.name}, {SITE_CONTACT.address.lines.join(' ')}. See our{' '}
        <Link href="/privacy">Privacy Policy</Link> for full details on how we protect and handle your data.
      </p>
    </LegalPage>
  )
}
