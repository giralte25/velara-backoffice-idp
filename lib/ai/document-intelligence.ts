import axios from 'axios'

const DI_ENDPOINT = process.env.AZURE_DI_ENDPOINT || ''
const DI_KEY = process.env.AZURE_DI_KEY || ''
const API_VERSION = '2024-11-30'

export interface DIField {
  content?: string
  valueString?: string
  valueNumber?: number
  valueDate?: string
  valueCurrency?: { amount?: number; currencyCode?: string }
  valueArray?: DIField[]
  valueObject?: Record<string, DIField>
  confidence?: number
}

export interface DIAnalyzeResult {
  modelId: string
  content: string
  documents?: Array<{
    docType: string
    confidence: number
    fields: Record<string, DIField>
  }>
  pages?: Array<{
    pageNumber: number
    words?: Array<{ content: string; confidence: number }>
  }>
}

function pickString(field?: DIField): string | undefined {
  if (!field) return undefined
  return field.valueString ?? field.content ?? undefined
}

function pickNumber(field?: DIField): number | undefined {
  if (!field) return undefined
  return field.valueNumber ?? (field.content ? parseFloat(field.content) : undefined)
}

function pickDate(field?: DIField): string | undefined {
  if (!field) return undefined
  return field.valueDate ?? field.valueString ?? field.content ?? undefined
}

function pickAmount(field?: DIField): number | undefined {
  if (!field) return undefined
  return field.valueCurrency?.amount ?? field.valueNumber
}

async function analyzeDocument(modelId: string, base64: string, mimeType: string): Promise<DIAnalyzeResult> {
  if (!DI_ENDPOINT || !DI_KEY) throw new Error('Azure Document Intelligence credentials not configured')

  const endpoint = DI_ENDPOINT.endsWith('/') ? DI_ENDPOINT.slice(0, -1) : DI_ENDPOINT
  const startUrl = `${endpoint}/documentintelligence/documentModels/${modelId}:analyze?api-version=${API_VERSION}`

  // Iniciar análisis asíncrono (con retry ante 429)
  let startResp
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      startResp = await axios.post(
        startUrl,
        { base64Source: base64 },
        { headers: { 'Ocp-Apim-Subscription-Key': DI_KEY, 'Content-Type': 'application/json' } }
      )
      break
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 429 && attempt < 4) {
        await new Promise(r => setTimeout(r, 8000 * (attempt + 1)))
        continue
      }
      throw err
    }
  }
  if (!startResp) throw new Error('No se pudo iniciar el análisis en Azure DI')

  const operationUrl = startResp.headers['operation-location']
  if (!operationUrl) throw new Error('No se recibió operation-location de Azure DI')

  // Polling hasta que el análisis finalice
  for (let i = 0; i < 40; i++) {
    const wait = i < 5 ? 1500 : 2500
    await new Promise(r => setTimeout(r, wait))
    try {
      const pollResp = await axios.get(operationUrl, {
        headers: { 'Ocp-Apim-Subscription-Key': DI_KEY },
      })
      const { status, analyzeResult } = pollResp.data
      if (status === 'succeeded') return analyzeResult as DIAnalyzeResult
      if (status === 'failed') throw new Error(`Azure DI análisis fallido: ${JSON.stringify(pollResp.data)}`)
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 429) {
        // Rate limit en el polling: esperar más
        await new Promise(r => setTimeout(r, 5000))
        continue
      }
      throw err
    }
  }
  throw new Error('Timeout esperando resultado de Azure Document Intelligence')
}

// ─── FACTURA ──────────────────────────────────────────────────────────────────

export async function extractInvoiceWithDI(base64: string, mimeType: string) {
  const result = await analyzeDocument('prebuilt-invoice', base64, mimeType)
  const doc = result.documents?.[0]
  const fields = doc?.fields ?? {}

  const lines = (fields.Items?.valueArray ?? []).map(item => {
    const obj = item.valueObject ?? {}
    return {
      description: pickString(obj.Description) ?? pickString(obj.ProductCode) ?? '',
      sku: pickString(obj.ProductCode),
      quantity: pickNumber(obj.Quantity) ?? 1,
      unitPrice: pickAmount(obj.UnitPrice),
      unit: pickString(obj.Unit),
      vatRate: pickNumber(obj.TaxRate),
      total: pickAmount(obj.Amount),
      confidence: item.confidence,
    }
  })

  return {
    invoiceNumber: pickString(fields.InvoiceId) ?? pickString(fields.InvoiceNumber) ?? 'SIN-NUMERO',
    invoiceDate: pickDate(fields.InvoiceDate) ?? new Date().toISOString().slice(0, 10),
    dueDate: pickDate(fields.DueDate),
    poNumber: pickString(fields.PurchaseOrder),
    supplier: {
      name: pickString(fields.VendorName) ?? '',
      taxId: pickString(fields.VendorTaxId),
      address: pickString(fields.VendorAddress),
    },
    buyer: {
      name: pickString(fields.CustomerName),
      taxId: pickString(fields.CustomerTaxId),
    },
    lines,
    subtotal: pickAmount(fields.SubTotal) ?? 0,
    vatAmount: pickAmount(fields.TotalTax) ?? 0,
    total: pickAmount(fields.InvoiceTotal) ?? pickAmount(fields.AmountDue) ?? 0,
    currency: fields.InvoiceTotal?.valueCurrency?.currencyCode ?? 'EUR',
    paymentTerms: pickString(fields.PaymentTerm),
    overallConfidence: doc?.confidence ?? 0.5,
  }
}

// ─── ALBARÁN (usa prebuilt-layout para extracción de tabla + texto) ───────────

export async function extractDeliveryNoteWithDI(base64: string, mimeType: string) {
  const result = await analyzeDocument('prebuilt-layout', base64, mimeType)

  // El albarán no tiene modelo prebuilt específico: extraemos el texto completo
  // y luego parseamos heurísticamente las tablas
  const text = result.content ?? ''

  // Extraer número de albarán (busca patrones comunes: ALB-, DN-, ALBARAN, etc.)
  const dnMatch = text.match(/(?:ALB[AÁ]R[AÁ]N|DELIVERY\s*NOTE|DN|ALB)[\s\-#:]*([A-Z0-9\-\/]+)/i)
  const poMatch = text.match(/(?:PEDIDO|ORDER|PO|P\.O\.)[\s\-#:]*([A-Z0-9\-\/]+)/i)
  const dateMatch = text.match(/(?:FECHA|DATE)[\s:]*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i)
  const supplierMatch = text.match(/(?:PROVEEDOR|VENDOR|SUPPLIER|EMISOR|DE|FROM)[\s:]*([A-ZÁÉÍÓÚÑ][^\n]{3,60})/i)

  // Extraer líneas de tabla (busca filas con cantidad + descripción)
  const lineRegex = /([A-Z0-9\-]{4,20})\s+([\w\s,áéíóúñÁÉÍÓÚÑ]{5,50})\s+(\d+(?:[.,]\d+)?)\s*(UN|UDS?|KG|M|ML|L|PCS?)?/gi
  const lines: Array<{ sku: string; description: string; quantity: number; unit: string; confidence: number }> = []
  let m
  while ((m = lineRegex.exec(text)) !== null) {
    lines.push({
      sku: m[1],
      description: m[2].trim(),
      quantity: parseFloat(m[3].replace(',', '.')),
      unit: m[4] ?? 'UN',
      confidence: 0.75,
    })
  }

  return {
    deliveryNoteNumber: dnMatch?.[1] ?? `DN-${Date.now()}`,
    deliveryDate: dateMatch?.[1] ?? new Date().toISOString().slice(0, 10),
    poNumber: poMatch?.[1],
    supplier: {
      name: supplierMatch?.[1]?.trim() ?? 'Proveedor desconocido',
    },
    lines: lines.length > 0 ? lines : [{ description: 'Ver documento original', quantity: 0, confidence: 0.3 }],
    overallConfidence: lines.length > 0 ? 0.72 : 0.35,
  }
}

// ─── DEVOLUCIÓN (usa prebuilt-read + extracción heurística) ──────────────────

export async function extractReturnWithDI(base64: string, mimeType: string) {
  const result = await analyzeDocument('prebuilt-read', base64, mimeType)
  const text = result.content ?? ''

  const returnMatch = text.match(/(?:DEVOLUCI[ÓO]N|RETURN|RMA|NOTA\s+DE\s+ABONO)[\s\-#:]*([A-Z0-9\-\/]*)/i)
  const dateMatch = text.match(/(?:FECHA|DATE)[\s:]*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i)
  const invoiceMatch = text.match(/(?:FACTURA|INVOICE|FAC)[\s\-#:]*([A-Z0-9\-\/]+)/i)
  const poMatch = text.match(/(?:PEDIDO|ORDER|PO)[\s\-#:]*([A-Z0-9\-\/]+)/i)
  const supplierMatch = text.match(/(?:PROVEEDOR|VENDOR|SUPPLIER|DE|FROM)[\s:]*([A-ZÁÉÍÓÚÑ][^\n]{3,60})/i)

  const defectKeywords = ['defecto', 'defective', 'roto', 'broken', 'dañado', 'damaged']
  const wrongKeywords = ['erróneo', 'incorrecto', 'wrong', 'equivocado']
  const excessKeywords = ['exceso', 'excess', 'sobrante', 'surplus']
  const lowerText = text.toLowerCase()

  let reason: 'DEFECTIVE' | 'WRONG_ITEM' | 'EXCESS_QUANTITY' | 'DAMAGED' | 'OTHER' = 'OTHER'
  if (defectKeywords.some(k => lowerText.includes(k))) reason = 'DEFECTIVE'
  else if (wrongKeywords.some(k => lowerText.includes(k))) reason = 'WRONG_ITEM'
  else if (excessKeywords.some(k => lowerText.includes(k))) reason = 'EXCESS_QUANTITY'

  const lineRegex = /([A-Z0-9\-]{4,20})\s+([\w\s,áéíóúñÁÉÍÓÚÑ]{5,50})\s+(\d+(?:[.,]\d+)?)/gi
  const lines: Array<{ sku: string; description: string; quantity: number; confidence: number }> = []
  let m
  while ((m = lineRegex.exec(text)) !== null) {
    lines.push({ sku: m[1], description: m[2].trim(), quantity: parseFloat(m[3].replace(',', '.')), confidence: 0.7 })
  }

  return {
    returnDate: dateMatch?.[1] ?? new Date().toISOString().slice(0, 10),
    returnNumber: returnMatch?.[1] || undefined,
    originalInvoiceNumber: invoiceMatch?.[1],
    originalPoNumber: poMatch?.[1],
    supplier: { name: supplierMatch?.[1]?.trim() ?? 'Proveedor desconocido' },
    reason,
    currency: 'EUR',
    lines: lines.length > 0 ? lines : [],
    overallConfidence: 0.7,
  }
}

// ─── CLASIFICADOR RÁPIDO CON prebuilt-read ────────────────────────────────────

export async function classifyWithDI(base64: string, mimeType: string, filename: string) {
  try {
    const result = await analyzeDocument('prebuilt-read', base64, mimeType)
    const text = (result.content ?? '').toLowerCase()

    const invoiceKeywords = ['factura', 'invoice', 'número de factura', 'invoice number', 'importe total', 'iva', 'vat']
    const deliveryKeywords = ['albarán', 'albaran', 'delivery note', 'nota de entrega', 'cantidad entregada', 'recepción']
    const returnKeywords = ['devolución', 'devolucion', 'return', 'rma', 'nota de abono', 'crédito']

    const scores = {
      INVOICE: invoiceKeywords.filter(k => text.includes(k)).length,
      DELIVERY_NOTE: deliveryKeywords.filter(k => text.includes(k)).length,
      RETURN: returnKeywords.filter(k => text.includes(k)).length,
    }

    const docType = (Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0]) as 'INVOICE' | 'DELIVERY_NOTE' | 'RETURN'
    const maxScore = Math.max(...Object.values(scores))
    const confidence = maxScore === 0 ? 0.5 : Math.min(0.5 + maxScore * 0.1, 0.97)

    // Buscar PO y número de documento en el texto
    const poMatch = result.content?.match(/(?:PEDIDO|ORDER|PO|P\.O\.)[\s\-#:]*([A-Z0-9\-\/]+)/i)
    const docNumberMatch = result.content?.match(/(?:N[ÚU]M(?:ERO)?|N[°º]|NUMBER|#)[\s.:]*([A-Z0-9\-\/]+)/i)
    const supplierMatch = result.content?.match(/(?:PROVEEDOR|VENDOR|SUPPLIER|DE|FROM)[\s:]*([A-ZÁÉÍÓÚÑ][^\n]{3,40})/i)

    return {
      docType,
      confidence,
      reason: `Análisis de texto: ${Object.entries(scores).map(([t, s]) => `${t}=${s}`).join(', ')}. Clasificado por Azure Document Intelligence.`,
      poNumber: poMatch?.[1],
      documentNumber: docNumberMatch?.[1],
      supplierName: supplierMatch?.[1]?.trim(),
    }
  } catch {
    // Fallback al nombre de archivo
    const lower = filename.toLowerCase()
    if (lower.includes('albaran') || lower.includes('delivery')) return { docType: 'DELIVERY_NOTE' as const, confidence: 0.6, reason: 'Clasificado por nombre de archivo (DI falló)' }
    if (lower.includes('devolucion') || lower.includes('return')) return { docType: 'RETURN' as const, confidence: 0.6, reason: 'Clasificado por nombre de archivo (DI falló)' }
    return { docType: 'INVOICE' as const, confidence: 0.6, reason: 'Clasificado por defecto (DI falló)' }
  }
}
