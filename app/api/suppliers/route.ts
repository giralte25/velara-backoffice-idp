import { NextResponse } from 'next/server'
import { getSupplierScorecard } from '@/lib/analytics'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const scorecard = await getSupplierScorecard()
    return NextResponse.json(scorecard)
  } catch (err) {
    console.error('[suppliers]', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
