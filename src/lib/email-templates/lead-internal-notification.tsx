import * as React from 'react'
import {
  Body, Container, Head, Heading, Hr, Html, Preview, Section, Text,
} from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  fullName?: string
  contactNumber?: string
  emailAddress?: string
  sourcePage?: string
  notes?: string
  submittedAt?: string
  leadId?: string
  productLabel?: string
}

const LeadInternalNotification = ({
  fullName = '—',
  contactNumber = '—',
  emailAddress = '—',
  sourcePage = 'contact',
  notes = '',
  submittedAt = '',
  leadId = '',
  productLabel = 'General Enquiry',
}: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>New CredUnique {productLabel} enquiry from {fullName}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>New {productLabel} enquiry</Heading>
        <Text style={subtle}>A new enquiry has been submitted via the CredUnique website.</Text>

        <Section style={card}>
          <Row label="Product" value={productLabel} />
          <Row label="Name" value={fullName} />
          <Row label="Phone" value={contactNumber} />
          <Row label="Email" value={emailAddress} />
          <Row label="Source" value={sourcePage} />
          {notes ? <Row label="Details" value={notes} /> : null}
          {submittedAt ? <Row label="Submitted" value={submittedAt} /> : null}
        </Section>

        <Hr style={hr} />
        <Text style={footer}>Lead ID: {leadId}</Text>
        <Text style={footer}>CredUnique · Internal notification</Text>
      </Container>
    </Body>
  </Html>
)

const Row = ({ label, value }: { label: string; value: string }) => (
  <Text style={rowText}>
    <span style={rowLabel}>{label}:</span> {value}
  </Text>
)

export const template = {
  component: LeadInternalNotification,
  subject: (d: Record<string, any>) =>
    `New ${d?.productLabel ?? 'enquiry'} — ${d?.fullName ?? 'CredUnique website'}`,
  displayName: 'Lead — internal notification',
  previewData: {
    fullName: 'Jane Doe',
    contactNumber: '+91 98765 43210',
    emailAddress: 'jane@example.com',
    sourcePage: 'contact',
    submittedAt: '19 May 2026, 7:45 pm',
    leadId: 'sample-id-0001',
    productLabel: 'Personal Loan',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px', maxWidth: '560px', margin: '0 auto' }
const h1 = { fontSize: '20px', fontWeight: 'bold', color: '#0b1f3a', margin: '0 0 8px' }
const subtle = { fontSize: '13px', color: '#5b6b80', margin: '0 0 20px' }
const card = { backgroundColor: '#f5f7fb', borderRadius: '8px', padding: '16px 18px' }
const rowText = { fontSize: '14px', color: '#0b1f3a', margin: '6px 0', lineHeight: '1.5' }
const rowLabel = { fontWeight: 600, color: '#0b1f3a', marginRight: '6px' } as const
const hr = { border: 'none', borderTop: '1px solid #e5e9f0', margin: '24px 0 16px' }
const footer = { fontSize: '12px', color: '#8a94a6', margin: '4px 0' }
