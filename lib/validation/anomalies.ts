import prisma from '@/lib/prisma'

export interface AnomalyFlag {
  code: string
  severity: 'info' | 'warning' | 'error'
  message: string
}

/**
 * Detecta anomalías en un documento procesado.
 * Genera flags que se almacenan en Document.flags (JSON).
 */
export async function detectAnomalies(params: {
  supplierId?: string
  supplierIban?: string     // IBAN extraído del documento (si el proveedor lo incluye)
  totalAmount?: number
  docType: string
  poFound: boolean
  discrepanciesCount: number
}): Promise<AnomalyFlag[]> {
  const { supplierId, supplierIban, totalAmount, docType, poFound, discrepanciesCount } = params
  const flags: AnomalyFlag[] = []

  // ── Anomalía 1: factura sin pedido de compra ────────────────────────────────
  if (docType === 'INVOICE' && !poFound) {
    flags.push({
      code: 'INVOICE_WITHOUT_PO',
      severity: 'warning',
      message: 'Factura recibida sin pedido de compra asociado. Verificar si es compra directa autorizada.',
    })
  }

  // ── Anomalía 2: cambio de IBAN del proveedor ────────────────────────────────
  if (supplierId && supplierIban) {
    const supplier = await prisma.supplier.findUnique({ where: { id: supplierId }, select: { iban: true, name: true } })
    if (supplier?.iban && supplier.iban !== supplierIban) {
      flags.push({
        code: 'IBAN_CHANGE_DETECTED',
        severity: 'error',
        message: `ALERTA FRAUDE: El IBAN del documento (${supplierIban}) difiere del registrado para este proveedor (${supplier.iban}). Posible ataque BEC. NO procesar sin verificación manual.`,
      })
    }
  }

  // ── Anomalía 3: importe fuera de rango histórico ────────────────────────────
  if (supplierId && totalAmount && totalAmount > 0) {
    const historical = await prisma.document.aggregate({
      where: { supplierId, docType, NOT: { totalAmount: null } },
      _avg: { totalAmount: true },
      _count: true,
    })
    if (historical._count > 3 && historical._avg.totalAmount) {
      const avg = historical._avg.totalAmount
      const ratio = totalAmount / avg
      if (ratio > 3) {
        flags.push({
          code: 'AMOUNT_OUTLIER_HIGH',
          severity: 'warning',
          message: `Importe ${totalAmount.toFixed(2)}€ es ${ratio.toFixed(1)}x mayor que el promedio histórico de este proveedor (${avg.toFixed(2)}€).`,
        })
      }
    }
  }

  // ── Anomalía 4: muchas discrepancias ────────────────────────────────────────
  if (discrepanciesCount >= 3) {
    flags.push({
      code: 'HIGH_DISCREPANCY_COUNT',
      severity: 'warning',
      message: `El documento tiene ${discrepanciesCount} discrepancias. Revisar con atención antes de aprobar.`,
    })
  }

  return flags
}
