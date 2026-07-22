import * as React from 'react'
import { Body, Head, Html, Link, Preview } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  fullName?: string
  productLabel?: string
}

const PHONE_DISPLAY = '+91 99494 62001'
const PHONE_TEL = '+919949462001'
const WHATSAPP_URL =
  'https://wa.me/919949462001?text=Hello%20CredUnique%2C%20I%20would%20like%20to%20discuss%20my%20enquiry.'
const SUPPORT_EMAIL = 'support@credunique.com'
const WEBSITE_URL = 'https://www.credunique.com'
const LOGO_URL = 'https://www.credunique.com/brand/credunique-logo-email.png'

const LeadCustomerAcknowledgement = ({ fullName, productLabel }: Props) => {
  const greetingName = fullName?.trim() ? fullName.trim().replace(/\s+/g, ' ') : null
  const product = productLabel?.trim() || 'enquiry'
  const isGeneric = !productLabel || productLabel === 'General Enquiry'

  return (
    <Html lang="en" dir="ltr">
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="color-scheme" content="light only" />
        <meta name="supported-color-schemes" content="light" />
      </Head>

      <Preview>We have received your {isGeneric ? 'enquiry' : `${product} enquiry`} — CredUnique</Preview>
      <Body style={body}>
        <table
          role="presentation"
          width="100%"
          cellPadding="0"
          cellSpacing="0"
          border={0}
          style={wrapperTable}
        >
          <tbody>
            <tr>
              <td align="center" style={wrapperCell}>
                <table
                  role="presentation"
                  width="100%"
                  cellPadding="0"
                  cellSpacing="0"
                  border={0}
                  style={cardTable}
                >
                  <tbody>
                    <tr>
                      <td style={accentCell}>&nbsp;</td>
                    </tr>

                    <tr>
                      <td style={headerCell} align="center">
                        <img
                          src={LOGO_URL}
                          alt="CredUnique"
                          width="548"
                          height="172"
                          style={logoImg}
                        />

                      </td>
                    </tr>

                    <tr>
                      <td style={contentCell}>
                        <p style={heading}>
                          {greetingName ? `Hello ${greetingName},` : 'Hello,'}
                        </p>

                        <p style={paragraph}>
                          Thank you for reaching out about{' '}
                          <strong>{isGeneric ? 'your enquiry' : `a ${product}`}</strong>.
                          We have successfully received your enquiry, and a
                          member of our team will connect with you shortly
                          during working hours.
                        </p>

                        <p style={paragraph}>
                          We approach every enquiry with care — taking time to
                          understand your requirement before discussing
                          structure, documentation, or lender fit. An advisor
                          will be in touch soon to take this forward.
                        </p>

                        <p style={paragraphMuted}>
                          If your requirement is urgent, you may reach us
                          directly through WhatsApp or phone for faster
                          assistance.
                        </p>

                        <table
                          role="presentation"
                          cellPadding="0"
                          cellSpacing="0"
                          border={0}
                          style={buttonTable}
                        >
                          <tbody>
                            <tr>
                              <td align="center" style={buttonCell}>
                                <Link href={WHATSAPP_URL} style={buttonLink}>
                                  Message us on WhatsApp
                                </Link>
                              </td>
                            </tr>
                          </tbody>
                        </table>

                        <table
                          role="presentation"
                          width="100%"
                          cellPadding="0"
                          cellSpacing="0"
                          border={0}
                          style={contactTable}
                        >
                          <tbody>
                            <tr>
                              <td style={contactCell}>
                                <p style={contactLabel}>Phone</p>
                                <Link href={`tel:${PHONE_TEL}`} style={contactLink}>
                                  {PHONE_DISPLAY}
                                </Link>
                              </td>
                            </tr>
                            <tr>
                              <td style={contactDividerCell}>&nbsp;</td>
                            </tr>
                            <tr>
                              <td style={contactCell}>
                                <p style={contactLabel}>Email</p>
                                <Link
                                  href={`mailto:${SUPPORT_EMAIL}`}
                                  style={contactLink}
                                >
                                  {SUPPORT_EMAIL}
                                </Link>
                              </td>
                            </tr>
                          </tbody>
                        </table>

                        <table
                          role="presentation"
                          width="100%"
                          cellPadding="0"
                          cellSpacing="0"
                          border={0}
                          style={dividerTable}
                        >
                          <tbody>
                            <tr>
                              <td style={dividerCell}>&nbsp;</td>
                            </tr>
                          </tbody>
                        </table>

                        <p style={signature}>Warm regards,</p>
                        <p style={signatureStrong}>The CredUnique Team</p>
                      </td>
                    </tr>

                    <tr>
                      <td style={footerCell}>
                        <p style={footerBrand}>CredUnique</p>
                        <p style={footerSubtle}>
                          Powered by Gouranga Technologies LLP
                        </p>

                        <p style={footerAddress}>
                          Wellwork, Plot no. 8-3-323/3, Lower Ground Floor
                          <br />
                          Vasavi MPM Grand, Ameerpet
                          <br />
                          Hyderabad, Telangana – 500073, India
                          <br />
                          <span style={footerAddressMuted}>
                            Near Metro Pillar No. 1062
                          </span>
                        </p>

                        <p style={footerLinkRow}>
                          <Link href={WEBSITE_URL} style={footerLink}>
                            www.credunique.com
                          </Link>
                        </p>
                        <p style={footerLinkRow}>
                          <Link href={`mailto:${SUPPORT_EMAIL}`} style={footerLink}>
                            {SUPPORT_EMAIL}
                          </Link>
                        </p>
                        <p style={footerLinkRowLast}>
                          <Link href={`tel:${PHONE_TEL}`} style={footerLink}>
                            {PHONE_DISPLAY}
                          </Link>
                        </p>

                        <p style={footerCopyright}>
                          © {new Date().getFullYear()} CredUnique. All rights
                          reserved.
                        </p>
                        <p style={footerDisclaimer}>
                          Loans are subject to lender approval and applicable
                          T&amp;Cs.
                        </p>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>
      </Body>
    </Html>
  )
}

export const template = {
  component: LeadCustomerAcknowledgement,
  subject: (d: Record<string, any>) => {
    const label = d?.productLabel && d.productLabel !== 'General Enquiry'
      ? `${d.productLabel} enquiry`
      : 'enquiry'
    return `We have received your ${label} — CredUnique`
  },
  displayName: 'Lead — customer acknowledgement',
  previewData: { fullName: 'Jane Doe', productLabel: 'Personal Loan' },
} satisfies TemplateEntry

const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"

const NAVY = '#0f1b3d'
const NAVY_DEEP = '#0b1530'
const INK = '#1f2a44'
const MUTED = '#5b6478'
const SOFT = '#8a94a6'
const SURFACE = '#f6f8fb'
const BORDER = '#e5e9f0'
const WHATSAPP = '#25D366'

const body: React.CSSProperties = {
  backgroundColor: '#ffffff',
  margin: 0,
  padding: 0,
  width: '100%',
}

const wrapperTable: React.CSSProperties = {
  width: '100%',
  backgroundColor: SURFACE,
  margin: 0,
  padding: 0,
  borderCollapse: 'collapse',
}

const wrapperCell: React.CSSProperties = {
  padding: '20px 12px',
}

const cardTable: React.CSSProperties = {
  width: '100%',
  maxWidth: '600px',
  backgroundColor: '#ffffff',
  border: `1px solid ${BORDER}`,
  borderCollapse: 'collapse',
  margin: '0 auto',
}

const accentCell: React.CSSProperties = {
  backgroundColor: NAVY,
  height: '4px',
  lineHeight: '4px',
  fontSize: '4px',
  padding: 0,
}

const headerCell: React.CSSProperties = {
  padding: '26px 24px 24px',
  borderBottom: `1px solid ${BORDER}`,
  fontFamily: FONT_STACK,
  textAlign: 'center',
}

const contentCell: React.CSSProperties = {
  padding: '28px 20px 12px',
  fontFamily: FONT_STACK,
}

const footerCell: React.CSSProperties = {
  padding: '24px 20px 28px',
  borderTop: `1px solid ${BORDER}`,
  backgroundColor: SURFACE,
  fontFamily: FONT_STACK,
}

const wordmark: React.CSSProperties = {
  margin: 0,
  fontSize: '20px',
  lineHeight: '24px',
  fontWeight: 700,
  color: NAVY,
}

const logoImg: React.CSSProperties = {
  display: 'block',
  height: 'auto',
  width: '100%',
  maxWidth: '548px',
  margin: '0 auto',
  border: 0,
  outline: 'none',
  textDecoration: 'none',
}

const tagline: React.CSSProperties = {
  margin: '6px 0 0',
  fontSize: '11px',
  lineHeight: '16px',
  fontWeight: 600,
  letterSpacing: '2px',
  textTransform: 'uppercase',
  color: SOFT,
}

const heading: React.CSSProperties = {
  margin: '0 0 18px',
  fontSize: '22px',
  lineHeight: '30px',
  fontWeight: 600,
  color: NAVY_DEEP,
}

const paragraph: React.CSSProperties = {
  margin: '0 0 16px',
  fontSize: '15px',
  lineHeight: '25px',
  color: INK,
  wordBreak: 'break-word',
}

const paragraphMuted: React.CSSProperties = {
  margin: '0 0 24px',
  fontSize: '14px',
  lineHeight: '24px',
  color: MUTED,
  wordBreak: 'break-word',
}

const buttonTable: React.CSSProperties = {
  margin: '0 0 28px',
  borderCollapse: 'separate',
}

const buttonCell: React.CSSProperties = {
  backgroundColor: WHATSAPP,
  borderRadius: '6px',
}

const buttonLink: React.CSSProperties = {
  display: 'inline-block',
  padding: '12px 22px',
  fontSize: '14px',
  lineHeight: '14px',
  fontWeight: 600,
  color: '#ffffff',
  textDecoration: 'none',
}

const contactTable: React.CSSProperties = {
  width: '100%',
  backgroundColor: SURFACE,
  border: `1px solid ${BORDER}`,
  borderCollapse: 'collapse',
  margin: '0 0 12px',
}

const contactCell: React.CSSProperties = {
  padding: '18px 16px',
  verticalAlign: 'top',
}

const contactDividerCell: React.CSSProperties = {
  padding: 0,
  height: '1px',
  lineHeight: '1px',
  fontSize: '1px',
  backgroundColor: BORDER,
}

const contactLabel: React.CSSProperties = {
  margin: '0 0 8px',
  fontSize: '10px',
  lineHeight: '14px',
  fontWeight: 600,
  letterSpacing: '1.6px',
  textTransform: 'uppercase',
  color: SOFT,
}

const contactLink: React.CSSProperties = {
  display: 'block',
  fontSize: '14px',
  lineHeight: '22px',
  fontWeight: 600,
  color: NAVY,
  textDecoration: 'none',
  wordBreak: 'break-word',
}

const dividerTable: React.CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  margin: '0 0 18px',
}

const dividerCell: React.CSSProperties = {
  height: '1px',
  lineHeight: '1px',
  fontSize: '1px',
  backgroundColor: BORDER,
  padding: 0,
}

const signature: React.CSSProperties = {
  margin: 0,
  fontSize: '14px',
  lineHeight: '22px',
  color: MUTED,
}

const signatureStrong: React.CSSProperties = {
  margin: '2px 0 0',
  fontSize: '14px',
  lineHeight: '22px',
  fontWeight: 600,
  color: NAVY_DEEP,
}

const footerBrand: React.CSSProperties = {
  margin: '0 0 4px',
  fontSize: '13px',
  lineHeight: '18px',
  fontWeight: 700,
  color: NAVY,
}

const footerSubtle: React.CSSProperties = {
  margin: '0 0 14px',
  fontSize: '11px',
  lineHeight: '18px',
  color: SOFT,
}

const footerAddress: React.CSSProperties = {
  margin: '0 0 14px',
  fontSize: '12px',
  lineHeight: '20px',
  color: MUTED,
  wordBreak: 'break-word',
}

const footerAddressMuted: React.CSSProperties = {
  color: SOFT,
}

const footerLinkRow: React.CSSProperties = {
  margin: '0 0 8px',
  fontSize: '12px',
  lineHeight: '18px',
}

const footerLinkRowLast: React.CSSProperties = {
  margin: '0 0 14px',
  fontSize: '12px',
  lineHeight: '18px',
}

const footerLink: React.CSSProperties = {
  color: NAVY,
  textDecoration: 'none',
  wordBreak: 'break-word',
}

const footerCopyright: React.CSSProperties = {
  margin: '0 0 2px',
  fontSize: '11px',
  lineHeight: '18px',
  color: SOFT,
}

const footerDisclaimer: React.CSSProperties = {
  margin: 0,
  fontSize: '11px',
  lineHeight: '18px',
  color: SOFT,
}
