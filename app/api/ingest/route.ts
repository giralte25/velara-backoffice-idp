import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { classifyDocument, extractDocument } from '@/lib/ai/extract'
import { matchInvoice, matchDeliveryNote, matchReturn } from '@/lib/matching'
import type { InvoiceData, DeliveryNoteData, ReturnData } from '@/lib/ai/schemas'
import type { PurchaseOrder } from '@/lib/matching'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'

export const runtime = 'nodejs'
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

    // 3. Buscar proveedor en BD si se detectó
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

    // 6. Determinar estado
    const status = matchingResult.autoApprove ? 'AUTO_APPROVED' : 'NEEDS_REVIEW'

    // 7. Persistir
    const doc = await prisma.document.create({
      data: {
        filename: file.name,
        mimeType: file.type,
        fileBase64: base64,
        docType: classification.docType,
        status,
        confidence: classification.confidence,
        supplierId: supplierId ?? null,
        purchaseOrderId: po ? (await prisma.purchaseOrder.findUnique({ where: { poNumber: po.poNumber } }))?.id ?? null : null,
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
              llmModel: process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-4o',
              filename: file.name
            }),
          },
        },
      },
      include: { lineItems: true, auditLogs: true },
    })

    return NextResponse.json({
      id: doc.id,
      docType: doc.docType,
      status: doc.status,
      confidence: doc.confidence,
      matchingResult,
      discrepancies: matchingResult.discrepancies,
    })
  } catch (err) {
    console.error('[ingest] error:', err)
    return NextResponse.json({ error: 'Error procesando el documento', detail: String(err) }, { status: 500 })
  }
}
