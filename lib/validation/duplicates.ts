import prisma from '@/lib/prisma'

export interface DuplicateCheckResult {
  isDuplicate: boolean
  duplicateOfId?: string
  reason?: string
}

/**
 * Comprueba si un documento ya existe en la base de datos.
 * Criterios de duplicado (OR):
 *   1. Mismo proveedor + mismo número de documento
 *   2. Mismo proveedor + importe igual + fecha de emisión muy próxima (±3 días)
 */
export async function checkDuplicate(params: {
  supplierId?: string
  docNumber?: string
  totalAmount?: number
  issueDate?: Date
}): Promise<DuplicateCheckResult> {
  const { supplierId, docNumber, totalAmount, issueDate } = params

  if (!supplierId) return { isDuplicate: false }

  // Criterio 1: mismo número de documento y proveedor
  if (docNumber) {
    const existing = await prisma.document.findFirst({
      where: {
        supplierId,
        docNumber,
        NOT: { status: 'REJECTED' },
      },
      select: { id: true, filename: true },
    })
    if (existing) {
      return {
        isDuplicate: true,
        duplicateOfId: existing.id,
        reason: `Duplicado: ya existe un documento con número ${docNumber} del mismo proveedor (ID: ${existing.id})`,
      }
    }
  }

  // Criterio 2: mismo proveedor + importe idéntico + fecha próxima (±3 días)
  if (totalAmount && issueDate) {
    const dayMs = 3 * 24 * 60 * 60 * 1000
    const dateFrom = new Date(issueDate.getTime() - dayMs)
    const dateTo = new Date(issueDate.getTime() + dayMs)

    const existing = await prisma.document.findFirst({
      where: {
        supplierId,
        totalAmount,
        issueDate: { gte: dateFrom, lte: dateTo },
        NOT: { status: 'REJECTED' },
      },
      select: { id: true, filename: true, issueDate: true },
    })
    if (existing) {
      return {
        isDuplicate: true,
        duplicateOfId: existing.id,
        reason: `Posible duplicado: importe ${totalAmount}€ del mismo proveedor en fecha próxima (ID: ${existing.id})`,
      }
    }
  }

  return { isDuplicate: false }
}
