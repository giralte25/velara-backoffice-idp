import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const status = searchParams.get('status')
  const docType = searchParams.get('docType')

  const docs = await prisma.document.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(docType ? { docType } : {}),
    },
    include: { supplier: true, purchaseOrder: true, lineItems: true },
    orderBy: { createdAt: 'desc' },
  })

  type DocWithRelations = typeof docs[number]
  return NextResponse.json(docs.map((d: DocWithRelations) => ({
    id: d.id,
    filename: d.filename,
    docType: d.docType,
    status: d.status,
    confidence: d.confidence,
    supplierName: d.supplier?.name ?? null,
    poNumber: d.purchaseOrder?.poNumber ?? null,
    discrepancies: d.discrepancies ? JSON.parse(d.discrepancies) : [],
    lineCount: d.lineItems.length,
    createdAt: d.createdAt,
    processedAt: d.processedAt,
  })))
}
