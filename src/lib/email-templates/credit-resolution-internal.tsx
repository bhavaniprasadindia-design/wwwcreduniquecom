import * as React from 'react'
import {
  Body, Container, Head, Heading, Hr, Html, Preview, Section, Text,
} from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  caseReference?: string
  leadPriority?: string
  fullName?: string
  contactNumber?: string
  emailAddress?: string
  city?: string
  occupation?: string
  employmentType?: string
  monthlyIncomeRange?: string
  fundingObjective?: string
  preferredContactTime?: string
  creditScoreRange?: string
  hasOverdues?: string
  creditChallenges?: string
  reportUploaded?: string
  submittedAt?: string
  requestId?: string
}

const CreditResolutionInternal = ({
  caseReference = '—',
  leadPriority = '—',
  fullName = '—',
  contactNumber = '—',
  emailAddress = '—',
  city = '—',
  occupation = '—',
  employmentType = '—',
  monthlyIncomeRange = '—',
  fundingObjective = '—',
  preferredContactTime = '—',
  creditScoreRange = '—',
  hasOverdues = '—',
  creditChallenges = '—',
  reportUploaded = 'No',
  submittedAt = '',
  requestId = '',
}: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>New credit resolution request — {caseReference}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>New credit resolution request</Heading>
        <Text style={subtle}>
          A new Credit Resolution &amp; Funding Readiness assessment has been submitted.
        </Text>

        <Section style={highlight}>
          <HighlightRow label="Case Reference" value={caseReference} />
          <HighlightRow label="Lead Priority" value={leadPriority} />
          <HighlightRow label="Preferred Contact Time" value={preferredContactTime} />
          <HighlightRow label="Credit Report Uploaded" value={reportUploaded} />
        </Section>

        <Section style={card}>
          <Row label="Name" value={fullName} />
          <Row label="Phone" value={contactNumber} />
          <Row label="Email" value={emailAddress} />
          <Row label="City" value={city} />
          <Row label="Occupation" value={occupation} />
          <Row label="Employment Type" value={employmentType} />
          <Row label="Monthly Income" value={monthlyIncomeRange} />
          <Row label="Funding Objective" value={fundingObjective} />
          <Row label="Credit Score Range" value={creditScoreRange} />
          <Row label="Existing Overdues" value={hasOverdues} />
          <Row label="Current Challenges" value={creditChallenges} />
          {submittedAt ? <Row label="Submitted" value={submittedAt} /> : null}
        </Section>

        <Hr style={hr} />
        <Text style={footer}>Request ID: {requestId}</Text>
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

const HighlightRow = ({ label, value }: { label: string; value: string }) => (
  <Text style={highlightText}>
    <span style={highlightLabel}>{label}:</span> {value}
  </Text>
)

export const template = {
  component: CreditResolutionInternal,
  subject: (d: Record<string, any>) =>
    `New credit resolution request — ${d?.caseReference ?? 'CredUnique'} (${d?.leadPriority ?? 'NEW'})`,
  displayName: 'Credit Resolution — internal notification',
  previewData: {
    caseReference: 'CR-2026-0001',
    leadPriority: 'HIGH',
    fullName: 'Jane Doe',
    contactNumber: '+91 98765 43210',
    emailAddress: 'jane@example.com',
    city: 'Hyderabad',
    occupation: 'Business Owner',
    employmentType: 'Self-Employed',
    monthlyIncomeRange: '₹1,00,000 – ₹3,00,000',
    fundingObjective: 'Business Loan',
    preferredContactTime: 'Morning',
    creditScoreRange: '650 – 700',
    hasOverdues: 'Yes',
    creditChallenges: 'Low credit score, Documentation gaps',
    reportUploaded: 'Yes',
    submittedAt: '19 June 2026, 7:45 pm',
    requestId: 'sample-id-0001',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px', maxWidth: '560px', margin: '0 auto' }
const h1 = { fontSize: '20px', fontWeight: 'bold', color: '#0b1f3a', margin: '0 0 8px' }
const subtle = { fontSize: '13px', color: '#5b6b80', margin: '0 0 20px' }
const highlight = {
  backgroundColor: '#0b1f3a',
  borderRadius: '8px',
  padding: '16px 18px',
  margin: '0 0 14px',
}
const highlightText = { fontSize: '14px', color: '#e9eef6', margin: '6px 0', lineHeight: '1.5' }
const highlightLabel = { fontWeight: 600, color: '#c8a96b', marginRight: '6px' } as const
const card = { backgroundColor: '#f5f7fb', borderRadius: '8px', padding: '16px 18px' }
const rowText = { fontSize: '14px', color: '#0b1f3a', margin: '6px 0', lineHeight: '1.5' }
const rowLabel = { fontWeight: 600, color: '#0b1f3a', marginRight: '6px' } as const
const hr = { border: 'none', borderTop: '1px solid #e5e9f0', margin: '24px 0 16px' }
const footer = { fontSize: '12px', color: '#8a94a6', margin: '4px 0' }
