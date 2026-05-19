import * as React from 'react'
import {
  Body, Container, Head, Heading, Hr, Html, Preview, Text,
} from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  fullName?: string
}

const LeadCustomerAcknowledgement = ({ fullName }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Thank you for contacting CredUnique</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>
          {fullName ? `Thank you, ${fullName}` : 'Thank you for reaching out'}
        </Heading>
        <Text style={text}>
          We've received your enquiry and a member of the CredUnique team will
          get back to you shortly — typically within one business day.
        </Text>
        <Text style={text}>
          In the meantime, if your request is urgent, you can reply directly to
          this email and our team will pick it up.
        </Text>

        <Hr style={hr} />
        <Text style={signature}>Warm regards,</Text>
        <Text style={signatureBold}>The CredUnique Team</Text>
        <Text style={footer}>
          CredUnique · Trusted financial consultancy
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: LeadCustomerAcknowledgement,
  subject: 'We have received your enquiry — CredUnique',
  displayName: 'Lead — customer acknowledgement',
  previewData: { fullName: 'Jane' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px', maxWidth: '560px', margin: '0 auto' }
const h1 = { fontSize: '22px', fontWeight: 'bold', color: '#0b1f3a', margin: '0 0 16px' }
const text = { fontSize: '14px', color: '#3a4658', lineHeight: '1.6', margin: '0 0 14px' }
const hr = { border: 'none', borderTop: '1px solid #e5e9f0', margin: '24px 0 16px' }
const signature = { fontSize: '14px', color: '#3a4658', margin: '0' }
const signatureBold = { fontSize: '14px', color: '#0b1f3a', fontWeight: 600, margin: '2px 0 16px' }
const footer = { fontSize: '12px', color: '#8a94a6', margin: '4px 0 0' }
