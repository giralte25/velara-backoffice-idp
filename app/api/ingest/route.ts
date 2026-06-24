import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { classifyDocument, extractDocument } from '@/lib/ai/extract'
import { matchInvoice, matchDeliveryNote, matchReturn } from '@/lib/matching'
import { checkDuplicate } from '@/lib/validation/duplicates'
import { detectAnomalies } from '@/lib/validation/anomalies'
import type { InvoiceData, DeliveryNoteData, ReturnData } from '@/lib/ai/schemas'
import type { PurchaseOrder } from '@/lib/matching'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

async function getPO(poNumber: string): Promise<PurchaseOrder | undefined> {
  if (!poNumber) return undefined
  const po = await prisma.purchaseOrder.findUnique({
    where: { poNumber },
    include: { supplier: true, lines: true },
  })
  if (!po) return undefined
  return {
    poNumber: po.poNumber,
    supplierName: po.supplier.name,
    supplierTaxId: po.supplier.taxId,
    totalAmount: po.totalAmount,
    lines: po.lines.map((l: { sku: string; description: string; quantity: number; unitPrice: number }) => ({
      sku: l.sku,
      description: l.description,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
    })),
  }
}

/** Extrae campos consultables del objeto extraído por tipo de documento */
function extractQueryableFields(docType: string, extracted: Record<string, unknown>) {
  if (docType === 'INVOICE') {
    const inv = extracted as { invoiceNumber?: string; invoiceDate?: string; dueDate?: string; total?: number; subtotal?: number; currency?: string }
    return {
      docNumber: inv.invoiceNumber ?? null,
      issueDate: inv.invoiceDate ? new Date(inv.invoiceDate) : null,
      dueDate: inv.dueDate ? new Date(inv.dueDate) : null,
      totalAmount: inv.total ?? inv.subtotal ?? null,
      currency: inv.currency ?? null,
    }
  }
  if (docType === 'DELIVERY_NOTE') {
    const dn = extracted as { deliveryNoteNumber?: string; deliveryDate?: string }
    return {
      docNumber: dn.deliveryNoteNumber ?? null,
      issueDate: dn.deliveryDate ? new Date(dn.deliveryDate) : null,
      dueDate: null,
      totalAmount: null,
      currency: null,
    }
  }
  // RETURN
  const ret = extracted as { returnNumber?: string; returnDate?: string; totalCredit?: number; currency?: string }
  return {
    docNumber: ret.returnNumber ?? null,
    issueDate: ret.returnDate ? new Date(ret.returnDate) : null,
    dueDate: null,
    totalAmount: ret.totalCredit ?? null,
    currency: ret.currency ?? null,
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user?.role === 'Lector') {
      return NextResponse.json({ error: 'No autorizado. Permisos insuficientes.' }, { status: 403 })
    }

    const formData = await req.formData()
    const file = formData.get('file') as File | null
    if (!file) return NextResponse.json({ error: 'No se recibió ningún archivo' }, { status: 400 })

    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ error: 'Formato no soportado. Use PDF, JPEG, PNG o WEBP.' }, { status: 400 })
    }

    const bytes = await file.arrayBuffer()
    const base64 = Buffer.from(bytes).toString('base64')

    // 1. Clasificar
    const classification = await classifyDocument(base64, file.type, file.name)

    // 2. Buscar PO si se detectó
    const po = classification.poNumber ? await getPO(classification.poNumber) : undefined

    // 3. Buscar proveedor en BD
    let supplierId: string | undefined
    if (classification.supplierName) {
      const supplier = await prisma.supplier.findFirst({
        where: { name: { contains: classification.supplierName.slice(0, 6) } },
      })
      supplierId = supplier?.id
    }

    // 4. Extraer datos estructurados
    const extracted = await extractDocument(base64, file.type, classification.docType)

    // 5. Matching
    let matchingResult
    if (classification.docType === 'INVOICE') {
      matchingResult = matchInvoice(extracted as InvoiceData, po)
    } else if (classification.docType === 'DELIVERY_NOTE') {
      matchingResult = matchDeliveryNote(extracted as DeliveryNoteData, po)
    } else {
      matchingResult = matchReturn(extracted as ReturnData, po)
    }

    // 6. Extraer campos consultables
    const queryable = extractQueryableFields(classification.docType, extracted as Record<string, unknown>)

    // 7. Detectar duplicados
    const poRecord = po ? await prisma.purchaseOrder.findUnique({ where: { poNumber: po.poNumber } }) : null
    const dupCheck = await checkDuplicate({
      supplierId,
      docNumber: queryable.docNumber ?? undefined,
      totalAmount: queryable.totalAmount ?? undefined,
      issueDate: queryable.issueDate ?? undefined,
    })

    // 8. Detectar anomalías
    const anomalyFlags = await detectAnomalies({
      supplierId,
      totalAmount: queryable.totalAmount ?? undefined,
      docType: classification.docType,
      poFound: matchingResult.poFound,
      discrepanciesCount: matchingResult.discrepancies.length,
    })

    // 9. Determinar estado
    const isAnomaly = anomalyFlags.some(f => f.severity === 'error')
    const status = (matchingResult.autoApprove && !isAnomaly && !dupCheck.isDuplicate)
      ? 'AUTO_APPROVED'
      : 'NEEDS_REVIEW'

    // 10. Construir notificaciones a crear
    const notificationsToCreate: Array<{
      type: string; severity: string; title: string; message: string
    }> = []

    if (dupCheck.isDuplicate) {
      notificationsToCreate.push({
        type: 'DUPLICATE',
        severity: 'error',
        title: 'Documento duplicado detectado',
        message: dupCheck.reason ?? 'Documento duplicado',
      })
    }

    for (const flag of anomalyFlags) {
      notificationsToCreate.push({
        type: 'ANOMALY',
        severity: flag.severity,
        title: `Anomalía: ${flag.code}`,
        message: flag.message,
      })
    }

    if (status === 'NEEDS_REVIEW') {
      notificationsToCreate.push({
        type: 'REVIEW_NEEDED',
        severity: 'info',
        title: 'Documento requiere revisión',
        message: `${classification.docType} "${file.name}" requiere revisión manual.`,
      })
    }

    // Alerta de vencimiento próximo (facturas con dueDate en los próximos 7 días)
    if (classification.docType === 'INVOICE' && queryable.dueDate) {
      const daysUntilDue = Math.floor((queryable.dueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
      if (daysUntilDue >= 0 && daysUntilDue <= 7) {
        notificationsToCreate.push({
          type: 'PAYMENT_DUE',
          severity: 'warning',
          title: `Vencimiento en ${daysUntilDue} días`,
          message: `La factura "${file.name}" vence el ${queryable.dueDate.toLocaleDateString('es-ES')}. Importe: ${queryable.totalAmount?.toFixed(2) ?? '?'}${queryable.currency ?? '€'}`,
        })
      }
    }

    // 11. Persistir
    const doc = await prisma.document.create({
      data: {
        filename: file.name,
        mimeType: file.type,
        fileBase64: base64,
        docType: classification.docType,
        status,
        confidence: classification.confidence,
        // Campos consultables
        docNumber: queryable.docNumber,
        totalAmount: queryable.totalAmount,
        currency: queryable.currency,
        issueDate: queryable.issueDate,
        dueDate: queryable.dueDate,
        flags: anomalyFlags.length > 0 ? JSON.stringify(anomalyFlags) : null,
        // Relaciones
        supplierId: supplierId ?? null,
        purchaseOrderId: poRecord?.id ?? null,
        duplicateOfId: dupCheck.duplicateOfId ?? null,
        // JSON de procesamiento
        extractedData: JSON.stringify(extracted),
        matchingResult: JSON.stringify(matchingResult),
        discrepancies: JSON.stringify(matchingResult.discrepancies),
        processedAt: new Date(),
        lineItems: {
          create: (extracted as { lines?: Array<{ sku?: string; description: string; quantity: number; unitPrice?: number; unit?: string; vatRate?: number; total?: number; confidence?: number }> }).lines?.map(l => ({
            sku: l.sku ?? null,
            description: l.description,
            quantity: l.quantity,
            unitPrice: l.unitPrice ?? null,
            unit: l.unit ?? null,
            vatRate: l.vatRate ?? null,
            total: l.total ?? null,
            confidence: l.confidence ?? null,
          })) ?? [],
        },
        auditLogs: {
          create: {
            action: 'INGESTED',
            actor: 'system',
            details: JSON.stringify({
              classification,
              status,
              matchScore: matchingResult.matchScore,
              dupCheck,
              anomalyFlags,
              llmModel: process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-4o',
              filename: file.name,
            }),
          },
        },
        notifications: {
          create: notificationsToCreate,
        },
      },
      include: { lineItems: true, auditLogs: true },
    })

    return NextResponse.json({
      id: doc.id,
      docType: doc.docType,
      status: doc.status,
      confidence: doc.confidence,
      docNumber: doc.docNumber,
      totalAmount: doc.totalAmount,
      matchingResult,
      discrepancies: matchingResult.discrepancies,
      flags: anomalyFlags,
      isDuplicate: dupCheck.isDuplicate,
      notificationsCreated: notificationsToCreate.length,
    })
  } catch (err) {
    console.error('[ingest] error:', err)
    return NextResponse.json({ error: 'Error procesando el documento', detail: String(err) }, { status: 500 })
  }
}
