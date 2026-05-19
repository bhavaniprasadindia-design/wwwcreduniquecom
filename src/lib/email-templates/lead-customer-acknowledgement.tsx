import * as React from 'react'
import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Row,
  Section,
  Text,
} from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  fullName?: string
}

const PHONE_DISPLAY = '+91 99494 62001'
const PHONE_TEL = '+919949462001'
const WHATSAPP_URL =
  'https://wa.me/919949462001?text=Hello%20CredUnique%2C%20I%20would%20like%20to%20discuss%20my%20enquiry.'
const SUPPORT_EMAIL = 'support@credunique.com'
const WEBSITE_URL = 'https://www.credunique.com'

const LeadCustomerAcknowledgement = ({ fullName }: Props) => {
  const greetingName = fullName?.trim() ? fullName.trim().split(/\s+/)[0] : null

  return (
    <Html lang="en" dir="ltr">
      <Head>
        <style>{`
          @media only screen and (max-width: 480px) {
            .contact-col {
              display: block !important;
              width: 100% !important;
              padding: 0 0 16px 0 !important;
              box-sizing: border-box !important;
            }
            .contact-col:last-child { padding-bottom: 0 !important; }
            .contact-value { font-size: 15px !important; word-break: break-word !important; }
          }
        `}</style>
      </Head>

      <Preview>We have received your enquiry — CredUnique</Preview>
      <Body style={main}>
        <Container style={outerContainer}>
          {/* Navy accent bar */}
          <div style={accentBar} />

          {/* Header */}
          <Section style={header}>
            <Text style={wordmark}>CredUnique</Text>
            <Text style={tagline}>Strategic Loan Guidance</Text>
          </Section>

          {/* Body */}
          <Section style={bodySection}>
            <Heading style={h1}>
              {greetingName ? `Hello ${greetingName},` : 'Hello,'}
            </Heading>

            <Text style={paragraph}>
              Thank you for contacting CredUnique. We have successfully received
              your enquiry, and a member of our team will connect with you
              shortly during working hours.
            </Text>

            <Text style={paragraph}>
              We approach every enquiry with care — taking time to understand
              your requirement before discussing structure, documentation, or
              lender fit. An advisor will be in touch soon to take this forward.
            </Text>

            <Text style={paragraphMuted}>
              If your requirement is urgent, you may reach us directly through
              WhatsApp or phone for faster assistance.
            </Text>

            {/* CTA */}
            <Section style={ctaWrapper}>
              <Button href={WHATSAPP_URL} style={whatsappButton}>
                Message us on WhatsApp
              </Button>
            </Section>

            {/* Contact card */}
            <Section style={contactCard}>
              <Row>
                <Column className="contact-col" style={contactCol}>
                  <Text style={contactLabel}>Phone</Text>
                  <Link href={`tel:${PHONE_TEL}`} style={contactValueLink} className="contact-value">
                    {PHONE_DISPLAY}
                  </Link>
                </Column>
                <Column className="contact-col" style={contactCol}>
                  <Text style={contactLabel}>Email</Text>
                  <Link href={`mailto:${SUPPORT_EMAIL}`} style={contactValueLink} className="contact-value">
                    {SUPPORT_EMAIL}
                  </Link>
                </Column>
              </Row>
            </Section>


            <Hr style={hr} />

            <Text style={signature}>Warm regards,</Text>
            <Text style={signatureBold}>The CredUnique Team</Text>
          </Section>

          {/* Footer */}
          <Section style={footerSection}>
            <Text style={footerBrand}>CredUnique</Text>
            <Text style={footerSubtle}>
              Powered by Gouranga Technologies LLP
            </Text>

            <Text style={footerAddress}>
              Wellwork, Plot no. 8-3-323/3, Ground Floor
              <br />
              Vasavi MPM Grand, Ameerpet
              <br />
              Hyderabad, Telangana – 500073, India
              <br />
              <span style={footerAddressMuted}>Near Metro Pillar No. 1062</span>
            </Text>

            <Text style={footerLinks}>
              <Link href={WEBSITE_URL} style={footerLink}>
                www.credunique.com
              </Link>
              {'  ·  '}
              <Link href={`mailto:${SUPPORT_EMAIL}`} style={footerLink}>
                {SUPPORT_EMAIL}
              </Link>
              {'  ·  '}
              <Link href={`tel:${PHONE_TEL}`} style={footerLink}>
                {PHONE_DISPLAY}
              </Link>
            </Text>

            <Text style={footerCopyright}>
              © {new Date().getFullYear()} CredUnique. All rights reserved.
            </Text>
            <Text style={footerDisclaimer}>
              Loans are subject to lender approval and applicable T&amp;Cs.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: LeadCustomerAcknowledgement,
  subject: 'We have received your enquiry — CredUnique',
  displayName: 'Lead — customer acknowledgement',
  previewData: { fullName: 'Jane Doe' },
} satisfies TemplateEntry

/* ---------- Styles ---------- */

const NAVY = '#0f1b3d'
const NAVY_DEEP = '#0b1530'
const INK = '#1f2a44'
const MUTED = '#5b6478'
const SOFT = '#8a94a6'
const SURFACE = '#f6f8fb'
const BORDER = '#e5e9f0'
const WHATSAPP = '#25D366'

const main: React.CSSProperties = {
  backgroundColor: SURFACE,
  fontFamily:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
  margin: 0,
  padding: '32px 12px',
}

const outerContainer: React.CSSProperties = {
  maxWidth: '600px',
  margin: '0 auto',
  backgroundColor: '#ffffff',
  borderRadius: '8px',
  overflow: 'hidden',
  border: `1px solid ${BORDER}`,
}

const accentBar: React.CSSProperties = {
  height: '4px',
  backgroundColor: NAVY,
  lineHeight: '4px',
  fontSize: '4px',
}

const header: React.CSSProperties = {
  padding: '28px 32px 20px',
  borderBottom: `1px solid ${BORDER}`,
}

const wordmark: React.CSSProperties = {
  fontSize: '20px',
  fontWeight: 700,
  letterSpacing: '-0.01em',
  color: NAVY,
  margin: 0,
  lineHeight: 1.2,
}

const tagline: React.CSSProperties = {
  fontSize: '11px',
  fontWeight: 500,
  letterSpacing: '0.18em',
  textTransform: 'uppercase',
  color: SOFT,
  margin: '6px 0 0',
}

const bodySection: React.CSSProperties = {
  padding: '32px 32px 8px',
}

const h1: React.CSSProperties = {
  fontSize: '22px',
  fontWeight: 600,
  color: NAVY_DEEP,
  margin: '0 0 18px',
  lineHeight: 1.3,
  letterSpacing: '-0.01em',
}

const paragraph: React.CSSProperties = {
  fontSize: '15px',
  color: INK,
  lineHeight: 1.65,
  margin: '0 0 16px',
}

const paragraphMuted: React.CSSProperties = {
  fontSize: '14px',
  color: MUTED,
  lineHeight: 1.65,
  margin: '0 0 24px',
}

const ctaWrapper: React.CSSProperties = {
  margin: '8px 0 28px',
}

const whatsappButton: React.CSSProperties = {
  backgroundColor: WHATSAPP,
  color: '#ffffff',
  fontSize: '14px',
  fontWeight: 600,
  textDecoration: 'none',
  padding: '12px 22px',
  borderRadius: '6px',
  display: 'inline-block',
}

const contactCard: React.CSSProperties = {
  backgroundColor: SURFACE,
  border: `1px solid ${BORDER}`,
  borderRadius: '6px',
  padding: '20px 22px',
  margin: '0 0 12px',
}

const contactCol: React.CSSProperties = {
  width: '50%',
  verticalAlign: 'top',
  paddingRight: '16px',
  boxSizing: 'border-box',
}

const contactLabel: React.CSSProperties = {
  fontSize: '10px',
  fontWeight: 600,
  letterSpacing: '0.16em',
  textTransform: 'uppercase',
  color: SOFT,
  margin: '0 0 6px',
}


const contactValueLink: React.CSSProperties = {
  fontSize: '14px',
  color: NAVY,
  textDecoration: 'none',
  fontWeight: 500,
}

const hr: React.CSSProperties = {
  border: 'none',
  borderTop: `1px solid ${BORDER}`,
  margin: '28px 0 18px',
}

const signature: React.CSSProperties = {
  fontSize: '14px',
  color: MUTED,
  margin: 0,
}

const signatureBold: React.CSSProperties = {
  fontSize: '14px',
  color: NAVY_DEEP,
  fontWeight: 600,
  margin: '2px 0 8px',
}

const footerSection: React.CSSProperties = {
  backgroundColor: SURFACE,
  borderTop: `1px solid ${BORDER}`,
  padding: '24px 32px 28px',
}

const footerBrand: React.CSSProperties = {
  fontSize: '13px',
  fontWeight: 700,
  color: NAVY,
  margin: '0 0 2px',
  letterSpacing: '-0.005em',
}

const footerSubtle: React.CSSProperties = {
  fontSize: '11px',
  color: SOFT,
  margin: '0 0 14px',
}

const footerAddress: React.CSSProperties = {
  fontSize: '12px',
  color: MUTED,
  lineHeight: 1.7,
  margin: '0 0 14px',
}

const footerAddressMuted: React.CSSProperties = {
  color: SOFT,
}

const footerLinks: React.CSSProperties = {
  fontSize: '12px',
  color: SOFT,
  margin: '0 0 12px',
  lineHeight: 1.6,
}

const footerLink: React.CSSProperties = {
  color: NAVY,
  textDecoration: 'none',
}

const footerCopyright: React.CSSProperties = {
  fontSize: '11px',
  color: SOFT,
  margin: '8px 0 2px',
}

const footerDisclaimer: React.CSSProperties = {
  fontSize: '11px',
  color: SOFT,
  margin: 0,
}
