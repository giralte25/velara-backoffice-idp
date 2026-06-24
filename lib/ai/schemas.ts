import { z } from 'zod'

export const DocType = z.enum(['INVOICE', 'DELIVERY_NOTE', 'RETURN'])
export type DocType = z.infer<typeof DocType>

// Esquema de clasificacion
export const ClassifySchema = z.object({
  docType: DocType,
  confidence: z.number().min(0).max(1),
  reason: z.string(),
  supplierName: z.string().optional(),
  poNumber: z.string().optional(),
  documentNumber: z.string().optional(),
})
export type ClassifyResult = z.infer<typeof ClassifySchema>

// Linea de documento comun
const LineItemSchema = z.object({
  sku: z.string().optional(),
  description: z.string(),
  quantity: z.number(),
  unitPrice: z.number().optional(),
  unit: z.string().optional(),
  vatRate: z.number().optional(),
  total: z.number().optional(),
  confidence: z.number().min(0).max(1).optional(),
})

// Factura de proveedor
export const InvoiceSchema = z.object({
  invoiceNumber: z.string(),
  invoiceDate: z.string(),
  dueDate: z.string().optional(),
  poNumber: z.string().optional(),
  supplier: z.object({
    name: z.string(),
    taxId: z.string().optional(),
    address: z.string().optional(),
  }),
  buyer: z.object({
    name: z.string().optional(),
    taxId: z.string().optional(),
  }).optional(),
  lines: z.array(LineItemSchema),
  subtotal: z.number(),
  vatAmount: z.number(),
  total: z.number(),
  currency: z.string().default('EUR'),
  paymentTerms: z.string().optional(),
  overallConfidence: z.number().min(0).max(1),
})
export type InvoiceData = z.infer<typeof InvoiceSchema>

// Albarán de entrega
export const DeliveryNoteSchema = z.object({
  deliveryNoteNumber: z.string(),
  deliveryDate: z.string(),
  poNumber: z.string().optional(),
  supplier: z.object({
    name: z.string(),
    taxId: z.string().optional(),
  }),
  deliveryAddress: z.string().optional(),
  lines: z.array(LineItemSchema),
  overallConfidence: z.number().min(0).max(1),
})
export type DeliveryNoteData = z.infer<typeof DeliveryNoteSchema>

// Solicitud de devolución
export const ReturnSchema = z.object({
  returnNumber: z.string().optional(),
  returnDate: z.string(),
  originalInvoiceNumber: z.string().optional(),
  originalPoNumber: z.string().optional(),
  supplier: z.object({
    name: z.string(),
    taxId: z.string().optional(),
  }),
  reason: z.enum(['DEFECTIVE', 'WRONG_ITEM', 'EXCESS_QUANTITY', 'DAMAGED', 'OTHER']),
  reasonDetail: z.string().optional(),
  lines: z.array(LineItemSchema),
  totalCredit: z.number().optional(),
  currency: z.string().default('EUR'),
  overallConfidence: z.number().min(0).max(1),
})
export type ReturnData = z.infer<typeof ReturnSchema>

export type ExtractedData = InvoiceData | DeliveryNoteData | ReturnData
