import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { buildSapPayload } from '@/lib/sap/export'
import type { ExtractedData } from '@/lib/ai/schemas'
import type { MatchingResult } from '@/lib/matching'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session || session.user?.role === 'Lector') {
    return NextResponse.json({ error: 'No autorizado. Permisos insuficientes.' }, { status: 403 })
  }

  const { id } = await params

  const doc = await prisma.document.findUnique({ where: { id } })
  if (!doc) return NextResponse.json({ error: 'Documento no encontrado' }, { status: 404 })
  if (doc.status !== 'APPROVED' && doc.status !== 'AUTO_APPROVED') {
    return NextResponse.json({ error: 'El documento debe estar aprobado antes de exportar a SAP' }, { status: 400 })
  }

  const extracted = doc.extractedData ? JSON.parse(doc.extractedData) as ExtractedData : {} as ExtractedData
  const matching = doc.matchingResult ? JSON.parse(doc.matchingResult) as MatchingResult : { poNumber: undefined, poFound: false, supplierMatch: false, lines: [], discrepancies: [], autoApprove: false, matchScore: 0 }

  const payload = buildSapPayload(id, doc.docType, extracted, matching)

  await prisma.document.update({
    where: { id },
    data: {
      status: 'EXPORTED',
      auditLogs: {
        create: {
          action: 'EXPORTED_SAP',
          actor: 'system',
          details: JSON.stringify({ idocType: payload.idocType, exportedAt: payload.exportedAt }),
        },
      },
    },
  })

  return NextResponse.json(payload)
}
