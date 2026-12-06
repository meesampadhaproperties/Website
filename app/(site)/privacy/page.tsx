import type { Metadata } from 'next'
import Link from 'next/link'
import { PRIVACY_POLICY_UPDATED, SITE_BRAND, SITE_CONTACT, siteTitle } from '@/lib/site-config'
import { ContactLine, LegalPage } from '@/components/site/LegalPage'

export const metadata: Metadata = {
  title: siteTitle('Privacy Policy'),
  alternates: { canonical: '/privacy' },
  description: `How ${SITE_BRAND || 'we'} collect${SITE_BRAND ? 's' : ''}, use${SITE_BRAND ? 's' : ''} and protect${SITE_BRAND ? 's' : ''} your personal information when you use this website, submit Meta Lead Ads, or message us on WhatsApp.`,
}

// Public Privacy Policy. Also used as the "Privacy Policy URL" for the Meta app (Lead Ads + WhatsApp Business Platform).
export default function PrivacyPage() {
  // Placeholder names ("CRM") are never shown on the public site
  const name = SITE_BRAND || 'our company'
  return (
    <LegalPage title="Privacy Policy" updated={PRIVACY_POLICY_UPDATED}>
      <p>
        This Privacy Policy explains how {name} (&quot;we&quot;, &quot;us&quot;, &quot;our&quot;) collects, uses,
        stores, and protects your personal information when you visit our website, submit an enquiry form (including
        Instant Forms / Lead Ads on Facebook and Instagram), or communicate with us via WhatsApp Business, phone, SMS,
        or email.
      </p>

      <section>
        <h2>1. Information we collect</h2>
        <ul>
          <li><strong>Contact details:</strong> your name, phone number, email address, and city or location.</li>
          <li><strong>Enquiry details:</strong> the property or project you express interest in, your form responses, preferred configuration or budget, and any messages you submit.</li>
          <li><strong>Meta Lead Ads details (Facebook &amp; Instagram):</strong> when you submit a Lead Ad form on Facebook or Instagram, Meta shares the fields you completed in that form along with the associated Page, Form ID, and Ad details so we can respond to your specific enquiry.</li>
          <li><strong>WhatsApp Business conversations:</strong> when you message our official WhatsApp Business number ({SITE_CONTACT.whatsappDisplay}) or tap interactive menu buttons (such as project exploration or contact options), or receive automated enquiry confirmations, we collect your WhatsApp phone number, profile display name, button selections, and chat messages through the Meta WhatsApp Cloud API.</li>
          <li><strong>Communication &amp; CRM records:</strong> timestamps and logs of follow-ups, call notes, site-visit scheduling, and emails or messages exchanged with our sales team.</li>
          <li><strong>Authorised Page administrator connections:</strong> when our authorised business administrators connect our own Facebook Pages to our internal CRM via Facebook Login, Meta provides Page identifiers and Page-scoped access tokens solely to retrieve Lead Ad submissions in real time.</li>
        </ul>
        <p className="mt-2">We do not ask for, and you should not send us, sensitive personal data such as bank account details, card numbers, or government ID numbers through enquiry forms or WhatsApp.</p>
      </section>

      <section>
        <h2>2. How we use your information</h2>
        <ul>
          <li>To respond to your enquiry and deliver requested project details, pricing, floor plans, location links, and brochures (including via automated WhatsApp welcome or brochure messages after an enquiry).</li>
          <li>To coordinate calls, site visits, and sales follow-ups with you.</li>
          <li>To unify repeat enquiries made with the same phone number across our website, Meta Lead Ads, and WhatsApp into a single lead record so our team can assist you consistently.</li>
          <li>To generate internal analytics and management lead reports for our authorised sales team.</li>
          <li>To verify consent and honour opt-out, correction, or deletion requests.</li>
        </ul>
        <p className="mt-2">
          We process your information based on your enquiry or consent when requesting property details, and for our
          legitimate business interest in responding to customer requests. <strong>We never sell, rent, or trade your
          personal information—including any Meta Lead Ads or WhatsApp data—to data brokers, third-party marketers, or
          unrelated organisations.</strong>
        </p>
      </section>

      <section>
        <h2>3. Who we share it with</h2>
        <p>Your information is accessible only to authorised personnel within {name} and the trusted infrastructure providers strictly needed to operate our website, CRM, and customer messaging, each bound by confidentiality and security obligations:</p>
        <ul className="mt-2">
          <li><strong>Cloud hosting &amp; database providers:</strong> Vercel (application hosting) and Supabase (encrypted PostgreSQL database and document storage).</li>
          <li><strong>Messaging &amp; platform providers:</strong> Meta Platforms, Inc. (WhatsApp Cloud API delivery and Facebook/Instagram Lead Ads retrieval) and our transactional email / SMS providers (for requested enquiries and updates).</li>
          <li><strong>Legal &amp; regulatory authorities:</strong> only when disclosure is strictly required by applicable law or lawful court order.</li>
        </ul>
      </section>

      <section>
        <h2>4. Data retention</h2>
        <p>
          We retain lead, enquiry, and WhatsApp conversation records only for as long as needed to fulfil your enquiry,
          support an active property purchase or after-sales communication, or satisfy statutory legal and tax
          obligations. Inactive or completed records that are no longer needed are deleted, and you may request earlier
          deletion at any time.
        </p>
      </section>

      <section>
        <h2>5. How we protect your information</h2>
        <p>
          All traffic is encrypted in transit using HTTPS/TLS, and data is stored on access-controlled cloud servers.
          Webhook payloads from Meta are cryptographically verified before processing, and internal CRM access
          is restricted by authentication and role-based permissions so team members see only what their role requires.
        </p>
      </section>

      <section>
        <h2>6. Opting out &amp; your privacy rights</h2>
        <p>Under India&apos;s Digital Personal Data Protection Act, 2023 and applicable Meta Platform Terms, you may at any time request to:</p>
        <ul className="mt-2">
          <li>access a summary of the personal information we hold about you;</li>
          <li>correct or update inaccurate contact details;</li>
          <li>withdraw consent or opt out of future WhatsApp, SMS, phone, or email communications (simply tell our team in WhatsApp chat or contact us below); or</li>
          <li>delete your personal data from our CRM.</li>
        </ul>
        <p className="mt-2">
          To exercise any of these rights or request deletion, contact us at <ContactLine />. We will verify your phone
          number or email and complete your request within <strong>30 days</strong>. Full step-by-step instructions are
          also published at <Link href="/data-deletion">how to delete your data</Link>.
        </p>
      </section>

      <section>
        <h2>7. Cookies &amp; tracking</h2>
        <p>Our public website does not use third-party advertising trackers or behavioural profiling cookies. Essential technical session cookies are used strictly for authenticated staff access inside the private CRM portal.</p>
      </section>

      <section>
        <h2>8. Children</h2>
        <p>Our services and real-estate enquiries are intended for adults aged 18 and over. We do not knowingly collect personal information from minors.</p>
      </section>

      <section>
        <h2>9. Changes to this policy</h2>
        <p>When we update this policy, we revise the &quot;Last updated&quot; date shown at the top of this page.</p>
      </section>

      <section>
        <h2>10. Contact &amp; Grievance Officer</h2>
        <p>
          For any privacy question, opt-out request, or data deletion enquiry, contact {name} at <ContactLine /> or write to our office:
        </p>
        <p className="mt-2 text-slate-600">
          <strong>{SITE_CONTACT.name}</strong>
          <br />
          {SITE_CONTACT.address.lines.join(' ')}
        </p>
      </section>
    </LegalPage>
  )
}
