import prisma from '@/lib/prisma'

export interface PlatformKpis {
  total: number
  autoApproved: number
  needsReview: number
  approved: number
  rejected: number
  exported: number
  withDuplicates: number
  withAnomalies: number
  autoApprovalRate: number
  avgConfidence: number
  backlog: number
  totalAmountProcessed: number
  estimatedHoursSaved: number
  byDocType: { INVOICE: number; DELIVERY_NOTE: number; RETURN: number }
  byMonth: Array<{ month: string; count: number; autoApproved: number }>
}

export async function getPlatformKpis(): Promise<PlatformKpis> {
  const [
    total, autoApproved, needsReview, approved, rejected, exported,
    withDuplicates, byType, aggConf, totalAmt,
  ] = await Promise.all([
    prisma.document.count(),
    prisma.document.count({ where: { status: 'AUTO_APPROVED' } }),
    prisma.document.count({ where: { status: 'NEEDS_REVIEW' } }),
    prisma.document.count({ where: { status: 'APPROVED' } }),
    prisma.document.count({ where: { status: 'REJECTED' } }),
    prisma.document.count({ where: { status: 'EXPORTED' } }),
    prisma.document.count({ where: { duplicateOfId: { not: null } } }),
    prisma.document.groupBy({ by: ['docType'], _count: true }),
    prisma.document.aggregate({ _avg: { confidence: true } }),
    prisma.document.aggregate({ _sum: { totalAmount: true } }),
  ])

  const withAnomalies = await prisma.document.count({
    where: { NOT: [{ flags: null }, { flags: '[]' }] },
  })

  const byDocType = { INVOICE: 0, DELIVERY_NOTE: 0, RETURN: 0 }
  for (const g of byType) {
    if (g.docType === 'INVOICE') byDocType.INVOICE = g._count
    if (g.docType === 'DELIVERY_NOTE') byDocType.DELIVERY_NOTE = g._count
    if (g.docType === 'RETURN') byDocType.RETURN = g._count
  }

  // Estimación de ahorro: ~30 min por documento procesado automáticamente
  const estimatedHoursSaved = (autoApproved * 0.5)

  const recentDocs = await prisma.document.findMany({
    select: { createdAt: true, status: true },
    orderBy: { createdAt: 'desc' },
    take: 200,
  })

  const monthMap = new Map<string, { count: number; autoApproved: number }>()
  for (const d of recentDocs) {
    const key = d.createdAt.toISOString().slice(0, 7)
    const existing = monthMap.get(key) ?? { count: 0, autoApproved: 0 }
    monthMap.set(key, {
      count: existing.count + 1,
      autoApproved: existing.autoApproved + (d.status === 'AUTO_APPROVED' ? 1 : 0),
    })
  }
  const byMonth = Array.from(monthMap.entries())
    .map(([month, v]) => ({ month, ...v }))
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-6)

  return {
    total,
    autoApproved,
    needsReview,
    approved,
    rejected,
    exported,
    withDuplicates,
    withAnomalies,
    autoApprovalRate: total > 0 ? Math.round((autoApproved / total) * 100) : 0,
    avgConfidence: Math.round((aggConf._avg.confidence ?? 0) * 100),
    backlog: needsReview,
    totalAmountProcessed: Math.round((totalAmt._sum.totalAmount ?? 0) * 100) / 100,
    estimatedHoursSaved: Math.round(estimatedHoursSaved * 10) / 10,
    byDocType,
    byMonth,
  }
}

export async function getSupplierScorecard() {
  const suppliers = await prisma.supplier.findMany({
    include: {
      documents: {
        select: {
          id: true, docType: true, status: true,
          discrepancies: true, totalAmount: true, createdAt: true,
        },
      },
    },
  })

  return suppliers.map(s => {
    const docs = s.documents
    const totalDocs = docs.length
    const withDiscrepancies = docs.filter(d => {
      const disc: string[] = d.discrepancies ? JSON.parse(d.discrepancies) : []
      return disc.length > 0
    }).length
    const totalAmount = docs.reduce((sum, d) => sum + (d.totalAmount ?? 0), 0)
    const returns = docs.filter(d => d.docType === 'RETURN').length
    const autoApproved = docs.filter(d => d.status === 'AUTO_APPROVED').length
    const rejected = docs.filter(d => d.status === 'REJECTED').length

    const score = totalDocs === 0 ? null : Math.max(0, Math.round(
      100 - (withDiscrepancies / totalDocs) * 60 - (returns / Math.max(totalDocs, 1)) * 30 - (rejected / Math.max(totalDocs, 1)) * 10
    ))

    return {
      id: s.id,
      name: s.name,
      taxId: s.taxId,
      iban: s.iban,
      email: s.email,
      totalDocuments: totalDocs,
      documentsWithDiscrepancies: withDiscrepancies,
      discrepancyRate: totalDocs > 0 ? Math.round((withDiscrepancies / totalDocs) * 100) : 0,
      autoApprovalRate: totalDocs > 0 ? Math.round((autoApproved / totalDocs) * 100) : 0,
      returns,
      rejected,
      totalAmountProcessed: Math.round(totalAmount * 100) / 100,
      reliabilityScore: score,
    }
  }).sort((a, b) => (b.reliabilityScore ?? -1) - (a.reliabilityScore ?? -1))
}
