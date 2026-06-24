import type { ClassifyResult, InvoiceData, DeliveryNoteData, ReturnData } from './schemas'

// Datos mock realistas para demo sin Azure
export function getMockClassify(filename: string): ClassifyResult {
  const lower = filename.toLowerCase()
  if (lower.includes('albaran') || lower.includes('delivery') || lower.includes('dn')) {
    return {
      docType: 'DELIVERY_NOTE',
      confidence: 0.94,
      reason: 'El documento contiene campos típicos de albarán: número de entrega, lineas de producto con cantidades, sin importes económicos principales.',
      supplierName: 'Suministros Hogar SL',
      poNumber: 'PO-2025-0412',
      documentNumber: 'ALB-2025-00847',
    }
  }
  if (lower.includes('devolucion') || lower.includes('return') || lower.includes('rma')) {
    return {
      docType: 'RETURN',
      confidence: 0.91,
      reason: 'El documento indica devolución de mercancía con motivo de defecto.',
      supplierName: 'DecorTextil SA',
      poNumber: 'PO-2025-0398',
      documentNumber: 'RET-2025-00123',
    }
  }
  // Por defecto: factura
  return {
    docType: 'INVOICE',
    confidence: 0.97,
    reason: 'El documento presenta estructura de factura: número de factura, fecha de vencimiento, importes con IVA desglosado.',
    supplierName: 'Suministros Hogar SL',
    poNumber: 'PO-2025-0412',
    documentNumber: 'FAC-2025-00321',
  }
}

export function getMockInvoice(): InvoiceData {
  return {
    invoiceNumber: 'FAC-2025-00321',
    invoiceDate: '2025-04-15',
    dueDate: '2025-05-15',
    poNumber: 'PO-2025-0412',
    supplier: { name: 'Suministros Hogar SL', taxId: 'B12345678', address: 'Calle Mayor 12, 28001 Madrid' },
    buyer: { name: 'Velara Group SA', taxId: 'A11223344' },
    lines: [
      { sku: 'SKU-COJIN-001', description: 'Cojín decorativo lino 50x50', quantity: 200, unitPrice: 8.5, unit: 'UN', vatRate: 21, total: 1700, confidence: 0.98 },
      { sku: 'SKU-VELA-002', description: 'Vela aromática lavanda 200g', quantity: 300, unitPrice: 5.2, unit: 'UN', vatRate: 21, total: 1560, confidence: 0.96 },
      { sku: 'SKU-MARCO-003', description: 'Marco foto madera 20x30', quantity: 150, unitPrice: 7.8, unit: 'UN', vatRate: 21, total: 1170, confidence: 0.95 },
    ],
    subtotal: 4430,
    vatAmount: 930.3,
    total: 5360.3,
    currency: 'EUR',
    paymentTerms: '30 días',
    overallConfidence: 0.97,
  }
}

export function getMockDeliveryNote(): DeliveryNoteData {
  return {
    deliveryNoteNumber: 'ALB-2025-00847',
    deliveryDate: '2025-04-18',
    poNumber: 'PO-2025-0412',
    supplier: { name: 'Suministros Hogar SL', taxId: 'B12345678' },
    deliveryAddress: 'Centro Distribución Madrid, C/ Logística 1',
    lines: [
      { sku: 'SKU-COJIN-001', description: 'Cojín decorativo lino 50x50', quantity: 195, unit: 'UN', confidence: 0.99 },
      { sku: 'SKU-VELA-002', description: 'Vela aromática lavanda 200g', quantity: 300, unit: 'UN', confidence: 0.99 },
      { sku: 'SKU-MARCO-003', description: 'Marco foto madera 20x30', quantity: 150, unit: 'UN', confidence: 0.97 },
    ],
    overallConfidence: 0.94,
  }
}

export function getMockReturn(): ReturnData {
  return {
    returnDate: '2025-04-22',
    originalInvoiceNumber: 'FAC-2025-00298',
    originalPoNumber: 'PO-2025-0398',
    supplier: { name: 'DecorTextil SA', taxId: 'A98765432' },
    reason: 'DEFECTIVE',
    reasonDetail: 'Cortinas recibidas con defecto de fabricación: costuras abiertas en 12 unidades.',
    lines: [
      { sku: 'SKU-CORTINA-010', description: 'Cortina blackout 140x260', quantity: 12, unitPrice: 32.0, unit: 'UN', total: 384, confidence: 0.95 },
    ],
    totalCredit: 384,
    currency: 'EUR',
    overallConfidence: 0.91,
  }
}
