import { generateObject } from 'ai'
import {
  ClassifySchema, InvoiceSchema, DeliveryNoteSchema, ReturnSchema,
  type ClassifyResult, type ExtractedData, type DocType,
} from './schemas'
import { getAzureModel, USE_MOCK } from './client'
import { getMockClassify, getMockInvoice, getMockDeliveryNote, getMockReturn } from './mock'
import {
  classifyWithDI,
  extractInvoiceWithDI,
  extractDeliveryNoteWithDI,
  extractReturnWithDI,
} from './document-intelligence'

// 'di' = Azure Document Intelligence (real, recomendado)
// 'openai' = Azure OpenAI GPT-4o multimodal
// 'mock' = datos de ejemplo sin Azure
const EXTRACTION_MODE = (process.env.EXTRACTION_MODE ?? (USE_MOCK ? 'mock' : 'di')).trim()

const CLASSIFY_PROMPT = `Eres un experto en documentos administrativos de compras para una empresa de retail.
Analiza el documento adjunto y determina:
1. El tipo de documento: INVOICE (factura de proveedor), DELIVERY_NOTE (albarán de entrega) o RETURN (solicitud de devolución)
2. Tu nivel de confianza (0-1)
3. El motivo de tu clasificación
4. El nombre del proveedor si aparece
5. El número de pedido de compra (PO) si aparece
6. El número de documento si aparece`

const INVOICE_PROMPT = `Extrae todos los datos estructurados de esta factura de proveedor.
Incluye: número de factura, fechas, datos del proveedor, datos del comprador, líneas de detalle con SKU/descripción/cantidad/precio/IVA, subtotal, IVA total, importe total, moneda y condiciones de pago.
Para cada campo asigna un nivel de confianza (0-1) según la legibilidad. Si un campo no aparece, omítelo.`

const DELIVERY_NOTE_PROMPT = `Extrae todos los datos estructurados de este albarán de entrega.
Incluye: número de albarán, fecha de entrega, número de pedido, proveedor, dirección de entrega y líneas con SKU/descripción/cantidad/unidad.
Para cada línea asigna un nivel de confianza (0-1).`

const RETURN_PROMPT = `Extrae todos los datos de esta solicitud de devolución.
Incluye: número de devolución (si lo hay), fecha, facturas/pedidos originales referenciados, proveedor, motivo de la devolución (DEFECTIVE/WRONG_ITEM/EXCESS_QUANTITY/DAMAGED/OTHER), descripción del motivo y líneas devueltas con cantidades e importes.`

function buildMessages(base64: string, mediaType: string, prompt: string) {
  return [
    {
      role: 'user' as const,
      content: [
        { type: 'text' as const, text: prompt },
        {
          type: 'file' as const,
          data: base64,
          mediaType: mediaType as 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp',
        },
      ],
    },
  ]
}

export async function classifyDocument(
  base64: string,
  mimeType: string,
  filename: string,
): Promise<ClassifyResult> {
  if (EXTRACTION_MODE === 'mock') return getMockClassify(filename)

  if (EXTRACTION_MODE === 'di') {
    return classifyWithDI(base64, mimeType, filename)
  }

  // OpenAI fallback
  const model = getAzureModel()
  const { object } = await generateObject({
    model,
    schema: ClassifySchema,
    messages: buildMessages(base64, mimeType, CLASSIFY_PROMPT),
  })
  return object
}

export async function extractDocument(
  base64: string,
  mimeType: string,
  docType: DocType,
): Promise<ExtractedData> {
  if (EXTRACTION_MODE === 'mock') {
    if (docType === 'INVOICE') return getMockInvoice()
    if (docType === 'DELIVERY_NOTE') return getMockDeliveryNote()
    return getMockReturn()
  }

  if (EXTRACTION_MODE === 'di') {
    if (docType === 'INVOICE') return extractInvoiceWithDI(base64, mimeType)
    if (docType === 'DELIVERY_NOTE') return extractDeliveryNoteWithDI(base64, mimeType)
    return extractReturnWithDI(base64, mimeType)
  }

  // OpenAI fallback
  const model = getAzureModel()

  if (docType === 'INVOICE') {
    const { object } = await generateObject({
      model,
      schema: InvoiceSchema,
      messages: buildMessages(base64, mimeType, INVOICE_PROMPT),
    })
    return object
  }

  if (docType === 'DELIVERY_NOTE') {
    const { object } = await generateObject({
      model,
      schema: DeliveryNoteSchema,
      messages: buildMessages(base64, mimeType, DELIVERY_NOTE_PROMPT),
    })
    return object
  }

  const { object } = await generateObject({
    model,
    schema: ReturnSchema,
    messages: buildMessages(base64, mimeType, RETURN_PROMPT),
  })
  return object
}
