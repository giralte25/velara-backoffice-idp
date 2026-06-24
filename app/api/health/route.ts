import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const results: Record<string, unknown> = {
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    dbProvider: 'sqlserver',
    env: (process.env.EXTRACTION_MODE ?? 'not set').trim(),
  }

  try {
    const count = await prisma.supplier.count()
    results.prismaRead = `OK (${count} suppliers)`
  } catch (e) {
    results.prismaRead = String(e)
  }

  try {
    const doc = await prisma.document.create({
      data: { filename: '__health__', mimeType: 'text/plain', fileBase64: 'dA==', docType: 'INVOICE', status: 'PENDING' },
    })
    await prisma.document.delete({ where: { id: doc.id } })
    results.prismaWrite = 'OK'
  } catch (e) {
    results.prismaWrite = String(e)
  }

  return NextResponse.json(results)
}
