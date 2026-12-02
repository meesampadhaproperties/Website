import type { Metadata } from 'next'
import Link from 'next/link'
import { SITE_BRAND, SITE_CONTACT, TERMS_UPDATED, siteTitle } from '@/lib/site-config'
import { ContactLine, LegalPage } from '@/components/site/LegalPage'

export const metadata: Metadata = {
  title: siteTitle('Terms & Conditions'),
  alternates: { canonical: '/terms' },
  description: `The terms for using the ${SITE_BRAND || 'our'} website, property enquiries and WhatsApp, SMS and email messages.`,
}

// Public Terms & Conditions: website use, property information, enquiries and messaging (WhatsApp, SMS, email).
export default function TermsPage() {
  const name = SITE_BRAND || 'our company'
  return (
    <LegalPage title="Terms & Conditions" updated={TERMS_UPDATED}>
      <p>
        These Terms &amp; Conditions apply when you use the {name} website, send us an enquiry, or talk to us on WhatsApp,
        phone, SMS or email. By using our website or contacting us, you agree to them. If you do not agree, please do not
        use the website.
      </p>

      <section>
        <h2>1. Who we are</h2>
        <p>
          {name} is a real estate advisory and sales company based in Hyderabad, Telangana. We help buyers find and
          enquire about residential and commercial properties offered by developers and owners.
        </p>
      </section>

      <section>
        <h2>2. Property information is a guide, not an offer</h2>
        <ul>
          <li>Prices, sizes, availability, possession dates, amenities, images, floor plans and layouts shown on this website or sent to you are indicative. They can change without notice.</li>
          <li>Images, renders and brochures are artistic impressions and may differ from the final project.</li>
          <li>Nothing on this website or in our messages is a legal offer, a contract or a booking. A purchase is only binding through a written agreement signed with the developer or owner.</li>
          <li>Before you pay anything, please check the project&apos;s RERA registration number on the official Telangana RERA website, and read the agreement and approvals carefully. You may take independent legal and financial advice.</li>
        </ul>
      </section>

      <section>
        <h2>3. Your enquiry</h2>
        <ul>
          <li>Please give correct information. Your name, mobile number and email must be yours or be shared with the owner&apos;s permission.</li>
          <li>By sending an enquiry, you agree that we may contact you about the property you asked about.</li>
          <li>You must be 18 or older to make an enquiry.</li>
          <li>A site visit or a call does not oblige you to buy, and does not oblige us to sell.</li>
        </ul>
      </section>

      <section>
        <h2>4. Messages on WhatsApp, SMS, phone and email</h2>
        <ul>
          <li>When you message our WhatsApp number, or ask us to contact you, you agree to receive replies and related updates about your enquiry on WhatsApp, SMS, phone or email.</li>
          <li>We only send promotional messages to people who have asked for them or who have contacted us.</li>
          <li>You can stop messages at any time. Reply <strong>STOP</strong> on WhatsApp or SMS, or tell our team. We will stop promotional messages.</li>
          <li>WhatsApp is provided by Meta Platforms, Inc. and is also subject to WhatsApp&apos;s own terms. Message and data charges from your mobile provider may apply.</li>
          <li>Please do not send bank details, card numbers, OTPs, passwords or ID numbers over chat. We will never ask for them.</li>
          <li>See our <Link href="/privacy">Privacy Policy</Link> for how we handle your information.</li>
        </ul>
      </section>

      <section>
        <h2>5. Payments</h2>
        <p>
          We do not collect booking amounts or payments on this website. Any payment must be made only to the account
          named in an official document of the developer or owner, and you should always confirm it with the developer
          before paying. If anyone asks you to pay to a personal account in our name, please contact us at once.
        </p>
      </section>

      <section>
        <h2>6. Using the website</h2>
        <ul>
          <li>Use it only for lawful purposes. Do not try to break into the website, collect its data automatically, or send false or harmful enquiries.</li>
          <li>The content on this website (text, logo, images and design) belongs to {name} or the people who allowed us to use it. You may not copy or reuse it for business without our written permission.</li>
          <li>Our website may link to other websites, such as maps, social media, or RERA. We do not control them and are not responsible for what they show.</li>
        </ul>
      </section>

      <section>
        <h2>7. Limits of our responsibility</h2>
        <p>
          We work to keep the information on this website correct and up to date, but we cannot promise that it is free
          of errors or always available. To the extent the law allows, {name} is not responsible for losses that come from
          relying only on the website or on a message, or from a decision made about a property, a developer&apos;s
          delay, or a change in price or approvals. This does not limit any right you have under law, including under
          consumer protection and RERA laws.
        </p>
      </section>

      <section>
        <h2>8. Changes to these terms</h2>
        <p>We may update these terms from time to time. The &quot;Last updated&quot; date at the top shows the latest version. Using the website after a change means you accept it.</p>
      </section>

      <section>
        <h2>9. Governing law</h2>
        <p>These terms are governed by the laws of India. Courts at Hyderabad, Telangana, have jurisdiction over any dispute, subject to any rights you have under law.</p>
      </section>

      <section>
        <h2>10. Contact</h2>
        <p>For any question about these terms, contact {name} at <ContactLine /> or write to:</p>
        <p className="mt-2 text-slate-600">
          <strong>{SITE_CONTACT.name}</strong>
          <br />
          {SITE_CONTACT.address.lines.join(' ')}
        </p>
      </section>
    </LegalPage>
  )
}
