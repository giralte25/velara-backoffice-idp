import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const actor = body.actor ?? 'admin'

  const doc = await prisma.document.findUnique({ where: { id } })
  if (!doc) return NextResponse.json({ error: 'Documento no encontrado' }, { status: 404 })

  const updated = await prisma.document.update({
    where: { id },
    data: {
      status: 'APPROVED',
      auditLogs: {
        create: {
          action: 'APPROVED',
          actor,
          details: JSON.stringify({ previousStatus: doc.status }),
        },
      },
    },
  })

  return NextResponse.json({ id: updated.id, status: updated.status })
}
