import * as React from 'react'
import { Body, Head, Html, Link, Preview } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  fullName?: string
  caseReference?: string
}

const PHONE_DISPLAY = '+91 63014 62001'
const PHONE_TEL = '+916301462001'
const WHATSAPP_URL =
  'https://wa.me/916301462001?text=Hello%20CredUnique%2C%20I%20would%20like%20to%20discuss%20my%20credit%20resolution%20assessment.'
const SUPPORT_EMAIL = 'support@credunique.com'
const WEBSITE_URL = 'https://www.credunique.com'

const CreditResolutionAcknowledgement = ({ fullName, caseReference }: Props) => {
  const greetingName = fullName?.trim() ? fullName.trim().replace(/\s+/g, ' ') : null

  return (
    <Html lang="en" dir="ltr">
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
      </Head>
      <Preview>Your credit resolution assessment request — CredUnique</Preview>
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
                      <td style={headerCell}>
                        <p style={wordmark}>CredUnique</p>
                        <p style={tagline}>Structured Financial Guidance &amp; Funding Solutions</p>
                      </td>
                    </tr>

                    <tr>
                      <td style={contentCell}>
                        <p style={heading}>
                          {greetingName ? `Hello ${greetingName},` : 'Hello,'}
                        </p>

                        <p style={paragraph}>
                          Thank you for contacting CredUnique. We have successfully received
                          your Credit Resolution &amp; Funding Readiness assessment request.
                        </p>

                        {caseReference ? (
                          <table
                            role="presentation"
                            width="100%"
                            cellPadding="0"
                            cellSpacing="0"
                            border={0}
                            style={refTable}
                          >
                            <tbody>
                              <tr>
                                <td style={refCell}>
                                  <p style={refLabel}>Case Reference</p>
                                  <p style={refValue}>{caseReference}</p>
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        ) : null}

                        <p style={paragraph}>
                          Our team will review the information submitted and contact you
                          regarding the next stages of assessment. Please keep your case
                          reference handy for any follow-up.
                        </p>

                        <p style={paragraphMuted}>
                          If your requirement is urgent, you may reach us directly through
                          WhatsApp or phone for faster assistance.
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
                        <p style={footerLinkRowLast}>
                          <Link href={`mailto:${SUPPORT_EMAIL}`} style={footerLink}>
                            {SUPPORT_EMAIL}
                          </Link>
                        </p>

                        <p style={footerCopyright}>
                          © {new Date().getFullYear()} CredUnique. All rights
                          reserved.
                        </p>
                        <p style={footerDisclaimer}>
                          CredUnique provides advisory and guidance services only and is not a
                          lender or credit bureau. Outcomes are subject to lender evaluation and
                          applicable policies.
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
  component: CreditResolutionAcknowledgement,
  subject: 'Credit Resolution Assessment Request Received — CredUnique',
  displayName: 'Credit Resolution — customer acknowledgement',
  previewData: { fullName: 'Jane Doe', caseReference: 'CR-2026-0001' },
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
const GOLD = '#c8a96b'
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
  padding: '28px 20px 20px',
  borderBottom: `1px solid ${BORDER}`,
  fontFamily: FONT_STACK,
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

const tagline: React.CSSProperties = {
  margin: '6px 0 0',
  fontSize: '11px',
  lineHeight: '16px',
  fontWeight: 600,
  letterSpacing: '1.4px',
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

const refTable: React.CSSProperties = {
  width: '100%',
  backgroundColor: SURFACE,
  border: `1px solid ${BORDER}`,
  borderLeft: `4px solid ${GOLD}`,
  borderCollapse: 'collapse',
  margin: '0 0 20px',
}

const refCell: React.CSSProperties = {
  padding: '16px 18px',
}

const refLabel: React.CSSProperties = {
  margin: '0 0 6px',
  fontSize: '10px',
  lineHeight: '14px',
  fontWeight: 600,
  letterSpacing: '1.6px',
  textTransform: 'uppercase',
  color: SOFT,
}

const refValue: React.CSSProperties = {
  margin: 0,
  fontSize: '18px',
  lineHeight: '24px',
  fontWeight: 700,
  color: NAVY,
  letterSpacing: '0.5px',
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
