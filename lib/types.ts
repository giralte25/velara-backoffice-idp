export type DocStatus =
  | 'PENDING'
  | 'AUTO_APPROVED'
  | 'NEEDS_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXPORTED'

export type DocType = 'INVOICE' | 'DELIVERY_NOTE' | 'RETURN'

export interface DocumentSummary {
  id: string
  filename: string
  docType: DocType
  status: DocStatus
  confidence: number | null
  supplierName: string | null
  poNumber: string | null
  discrepancies: string[]
  lineCount: number
  createdAt: string
  processedAt: string | null
}

export interface AuditLog {
  id: string
  action: string
  actor: string
  details: string | null
  createdAt: string
}

export interface DocumentDetail extends DocumentSummary {
  mimeType: string
  fileBase64: string
  notes: string | null
  extractedData: Record<string, unknown> | null
  matchingResult: {
    poNumber?: string
    poFound: boolean
    supplierMatch: boolean
    lines: Array<{
      sku?: string
      description: string
      poQuantity?: number
      docQuantity: number
      unitPrice?: number
      poUnitPrice?: number
      deviation?: number
      priceDeviation?: number
      status: string
    }>
    discrepancies: string[]
    autoApprove: boolean
    matchScore: number
  } | null
  lineItems: Array<{
    id: string
    sku?: string
    description: string
    quantity: number
    unitPrice?: number
    unit?: string
    vatRate?: number
    total?: number
    confidence?: number
  }>
  auditLogs: AuditLog[]
  purchaseOrder?: {
    poNumber: string
    totalAmount: number
    lines: Array<{ sku: string; description: string; quantity: number; unitPrice: number }>
  } | null
}

export const STATUS_LABELS: Record<DocStatus, string> = {
  PENDING:       'Pendiente',
  AUTO_APPROVED: 'Auto-aprobado',
  NEEDS_REVIEW:  'Requiere revisión',
  APPROVED:      'Aprobado',
  REJECTED:      'Rechazado',
  EXPORTED:      'Exportado a SAP',
}

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  INVOICE:       'Factura',
  DELIVERY_NOTE: 'Albarán',
  RETURN:        'Devolución',
}

// Paleta exclusivamente azul/slate
export const STATUS_COLORS: Record<DocStatus, { bg: string; text: string; dot: string }> = {
  PENDING:        { bg: '#f1f5f9', text: '#475569', dot: '#94a3b8' },
  AUTO_APPROVED:  { bg: '#dbeafe', text: '#1d4ed8', dot: '#3b82f6' },
  NEEDS_REVIEW:   { bg: '#e0e7ff', text: '#3730a3', dot: '#6366f1' },
  APPROVED:       { bg: '#bfdbfe', text: '#1e40af', dot: '#2563eb' },
  REJECTED:       { bg: '#e2e8f0', text: '#334155', dot: '#64748b' },
  EXPORTED:       { bg: '#0f2850', text: '#93c5fd', dot: '#60a5fa' },
}
