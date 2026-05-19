import type { ComponentType } from 'react'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
}

import { template as leadInternalNotification } from './lead-internal-notification'
import { template as leadCustomerAcknowledgement } from './lead-customer-acknowledgement'

export const TEMPLATES: Record<string, TemplateEntry> = {
  'lead-internal-notification': leadInternalNotification,
  'lead-customer-acknowledgement': leadCustomerAcknowledgement,
}
