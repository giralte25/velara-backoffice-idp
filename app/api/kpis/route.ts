import { NextResponse } from 'next/server'
import { getPlatformKpis } from '@/lib/analytics'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const kpis = await getPlatformKpis()
    return NextResponse.json(kpis)
  } catch (err) {
    console.error('[kpis]', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
