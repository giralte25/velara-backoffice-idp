import type { InvoiceData, DeliveryNoteData, ReturnData } from '@/lib/ai/schemas'

export interface MatchingLine {
  sku?: string
  description: string
  poQuantity?: number
  docQuantity: number
  unitPrice?: number
  poUnitPrice?: number
  deviation?: number      // % diferencia cantidad
  priceDeviation?: number // % diferencia precio
  status: 'OK' | 'SHORT' | 'EXCESS' | 'PRICE_MISMATCH' | 'NOT_FOUND'
}

export interface MatchingResult {
  poNumber?: string
  poFound: boolean
  supplierMatch: boolean
  lines: MatchingLine[]
  discrepancies: string[]
  autoApprove: boolean
  matchScore: number // 0-1
}

export interface POLine {
  sku: string
  description: string
  quantity: number
  unitPrice: number
}

export interface PurchaseOrder {
  poNumber: string
  supplierName?: string
  supplierTaxId?: string
  totalAmount: number
  lines: POLine[]
}

const QUANTITY_TOLERANCE = 0.02  // 2% tolerancia en cantidad
const PRICE_TOLERANCE = 0.03     // 3% tolerancia en precio
const MIN_CONFIDENCE = 0.75      // confianza mínima para auto-aprobar

function normalize(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function matchLine(poLines: POLine[], sku?: string, description?: string): POLine | undefined {
  if (sku) {
    const found = poLines.find(l => normalize(l.sku) === normalize(sku))
    if (found) return found
  }
  if (description) {
    return poLines.find(l => normalize(l.description).includes(normalize(description).slice(0, 8)))
  }
  return undefined
}

export function matchDeliveryNote(doc: DeliveryNoteData, po?: PurchaseOrder): MatchingResult {
  const discrepancies: string[] = []
  const lines: MatchingLine[] = []

  const poFound = !!po
  const supplierMatch = po
    ? (doc.supplier.taxId
        ? normalize(doc.supplier.taxId) === normalize(po.supplierTaxId ?? '')
        : normalize(doc.supplier.name).includes(normalize(po.supplierName ?? '').slice(0, 6)))
    : false

  if (!poFound) discrepancies.push(`Pedido ${doc.poNumber ?? 'desconocido'} no encontrado en el sistema`)
  if (poFound && !supplierMatch) discrepancies.push('El proveedor del albarán no coincide con el del pedido')

  for (const line of doc.lines) {
    const poLine = po ? matchLine(po.lines, line.sku, line.description) : undefined
    if (!poLine) {
      lines.push({ sku: line.sku, description: line.description, docQuantity: line.quantity, status: 'NOT_FOUND' })
      discrepancies.push(`Línea no encontrada en pedido: ${line.sku ?? line.description}`)
      continue
    }
    const deviation = (line.quantity - poLine.quantity) / poLine.quantity
    let status: MatchingLine['status'] = 'OK'
    if (deviation < -QUANTITY_TOLERANCE) {
      status = 'SHORT'
      discrepancies.push(`${line.sku}: entregado ${line.quantity} vs pedido ${poLine.quantity} (faltante)`)
    } else if (deviation > QUANTITY_TOLERANCE) {
      status = 'EXCESS'
      discrepancies.push(`${line.sku}: entregado ${line.quantity} vs pedido ${poLine.quantity} (exceso)`)
    }
    lines.push({ sku: line.sku, description: line.description, poQuantity: poLine.quantity, docQuantity: line.quantity, deviation, status })
  }

  const matchScore = lines.length === 0 ? 0 : lines.filter(l => l.status === 'OK').length / lines.length
  const autoApprove = poFound && supplierMatch && discrepancies.length === 0 && doc.overallConfidence >= MIN_CONFIDENCE

  return { poNumber: doc.poNumber, poFound, supplierMatch, lines, discrepancies, autoApprove, matchScore }
}

export function matchInvoice(doc: InvoiceData, po?: PurchaseOrder): MatchingResult {
  const discrepancies: string[] = []
  const lines: MatchingLine[] = []

  const poFound = !!po
  const supplierMatch = po
    ? (doc.supplier.taxId
        ? normalize(doc.supplier.taxId) === normalize(po.supplierTaxId ?? '')
        : normalize(doc.supplier.name).includes(normalize(po.supplierName ?? '').slice(0, 6)))
    : false

  if (!poFound) discrepancies.push(`Pedido ${doc.poNumber ?? 'desconocido'} no encontrado en el sistema`)
  if (poFound && !supplierMatch) discrepancies.push('El proveedor de la factura no coincide con el del pedido')

  let invoicedTotal = 0
  for (const line of doc.lines) {
    const poLine = po ? matchLine(po.lines, line.sku, line.description) : undefined
    if (!poLine) {
      lines.push({ sku: line.sku, description: line.description, docQuantity: line.quantity, unitPrice: line.unitPrice, status: 'NOT_FOUND' })
      discrepancies.push(`Línea no en pedido: ${line.sku ?? line.description}`)
      continue
    }

    const qtyDev = (line.quantity - poLine.quantity) / poLine.quantity
    const priceDev = line.unitPrice != null ? (line.unitPrice - poLine.unitPrice) / poLine.unitPrice : 0
    let status: MatchingLine['status'] = 'OK'

    if (Math.abs(priceDev) > PRICE_TOLERANCE) {
      status = 'PRICE_MISMATCH'
      discrepancies.push(`${line.sku}: precio facturado ${line.unitPrice}€ vs pedido ${poLine.unitPrice}€ (${(priceDev * 100).toFixed(1)}%)`)
    } else if (qtyDev < -QUANTITY_TOLERANCE) {
      status = 'SHORT'
      discrepancies.push(`${line.sku}: cantidad facturada ${line.quantity} vs pedido ${poLine.quantity}`)
    } else if (qtyDev > QUANTITY_TOLERANCE) {
      status = 'EXCESS'
      discrepancies.push(`${line.sku}: cantidad facturada ${line.quantity} excede pedido ${poLine.quantity}`)
    }

    invoicedTotal += (line.total ?? line.quantity * (line.unitPrice ?? 0))
    lines.push({ sku: line.sku, description: line.description, poQuantity: poLine.quantity, docQuantity: line.quantity, unitPrice: line.unitPrice, poUnitPrice: poLine.unitPrice, deviation: qtyDev, priceDeviation: priceDev, status })
  }

  // Validar total contra PO
  if (po && Math.abs(doc.subtotal - po.totalAmount) / po.totalAmount > 0.05) {
    discrepancies.push(`Total factura ${doc.subtotal}€ difiere >5% del total del pedido ${po.totalAmount}€`)
  }

  const matchScore = lines.length === 0 ? 0 : lines.filter(l => l.status === 'OK').length / lines.length
  const autoApprove = poFound && supplierMatch && discrepancies.length === 0 && doc.overallConfidence >= MIN_CONFIDENCE

  return { poNumber: doc.poNumber, poFound, supplierMatch, lines, discrepancies, autoApprove, matchScore }
}

export function matchReturn(doc: ReturnData, po?: PurchaseOrder): MatchingResult {
  const discrepancies: string[] = []
  const lines: MatchingLine[] = []

  const poRef = doc.originalPoNumber ?? doc.originalInvoiceNumber
  const poFound = !!po
  const supplierMatch = po
    ? normalize(doc.supplier.name).includes(normalize(po.supplierName ?? '').slice(0, 6))
    : false

  if (!poFound) discrepancies.push(`Pedido/factura original ${poRef ?? 'desconocido'} no encontrado`)

  for (const line of doc.lines) {
    const poLine = po ? matchLine(po.lines, line.sku, line.description) : undefined
    if (!poLine && po) {
      discrepancies.push(`Artículo devuelto no encontrado en pedido original: ${line.sku ?? line.description}`)
      lines.push({ sku: line.sku, description: line.description, docQuantity: line.quantity, status: 'NOT_FOUND' })
    } else {
      lines.push({ sku: line.sku, description: line.description, poQuantity: poLine?.quantity, docQuantity: line.quantity, unitPrice: line.unitPrice, poUnitPrice: poLine?.unitPrice, status: 'OK' })
    }
  }

  const matchScore = lines.length === 0 ? 0.5 : lines.filter(l => l.status === 'OK').length / lines.length
  // Las devoluciones siempre requieren revisión humana por política
  const autoApprove = false

  return { poNumber: poRef, poFound, supplierMatch, lines, discrepancies, autoApprove, matchScore }
}
