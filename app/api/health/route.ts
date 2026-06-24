import { NextResponse } from 'next/server'
import { ensureDb, getDbPath } from '@/lib/ensure-db'
import prisma from '@/lib/prisma'

export const runtime = 'nodejs'

export async function GET() {
  const results: Record<string, unknown> = {
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    dbPath: getDbPath(),
    env: process.env.EXTRACTION_MODE ?? 'not set',
  }

  // Test 1: ensureDb
  try {
    ensureDb()
    results.ensureDb = 'OK'
  } catch (e) {
    results.ensureDb = String(e)
  }

  // Test 2: Prisma read
  try {
    const count = await prisma.supplier.count()
    results.prismaRead = `OK (${count} suppliers)`
  } catch (e) {
    results.prismaRead = String(e)
  }

  // Test 3: Prisma write (create + delete temp document)
  try {
    const doc = await prisma.document.create({
      data: {
        filename: '__health_check__',
        mimeType: 'text/plain',
        fileBase64: 'dGVzdA==',
        docType: 'INVOICE',
        status: 'PENDING',
      },
    })
    await prisma.document.delete({ where: { id: doc.id } })
    results.prismaWrite = 'OK'
  } catch (e) {
    results.prismaWrite = String(e)
  }

  return NextResponse.json(results)
}
