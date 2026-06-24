import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const doc = await prisma.document.findUnique({
    where: { id },
    include: { supplier: true, purchaseOrder: { include: { lines: true } }, lineItems: true, auditLogs: { orderBy: { createdAt: 'asc' } } },
  })
  if (!doc) return NextResponse.json({ error: 'Documento no encontrado' }, { status: 404 })

  return NextResponse.json({
    ...doc,
    extractedData: doc.extractedData ? JSON.parse(doc.extractedData) : null,
    matchingResult: doc.matchingResult ? JSON.parse(doc.matchingResult) : null,
    discrepancies: doc.discrepancies ? JSON.parse(doc.discrepancies) : [],
  })
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await req.json()
  const { notes, extractedData } = body

  const updated = await prisma.document.update({
    where: { id },
    data: {
      ...(notes !== undefined ? { notes } : {}),
      ...(extractedData !== undefined ? { extractedData: JSON.stringify(extractedData) } : {}),
    },
  })

  return NextResponse.json({ id: updated.id, notes: updated.notes })
}
