import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const soloNoLeidas = searchParams.get('unread') === 'true'

    const notifications = await prisma.notification.findMany({
      where: soloNoLeidas ? { read: false } : {},
      include: { document: { select: { filename: true, docType: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })

    const unreadCount = await prisma.notification.count({ where: { read: false } })

    return NextResponse.json({
      notifications: notifications.map(n => ({
        id: n.id,
        type: n.type,
        severity: n.severity,
        title: n.title,
        message: n.message,
        read: n.read,
        documentId: n.documentId,
        documentFilename: n.document?.filename ?? null,
        documentType: n.document?.docType ?? null,
        createdAt: n.createdAt,
      })),
      unreadCount,
    })
  } catch (err) {
    console.error('[notifications GET]', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { ids, markAll } = await req.json()

    if (markAll) {
      await prisma.notification.updateMany({ where: { read: false }, data: { read: true } })
      return NextResponse.json({ updated: 'all' })
    }

    if (Array.isArray(ids) && ids.length > 0) {
      await prisma.notification.updateMany({ where: { id: { in: ids } }, data: { read: true } })
      return NextResponse.json({ updated: ids.length })
    }

    return NextResponse.json({ error: 'Proporciona ids o markAll:true' }, { status: 400 })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
