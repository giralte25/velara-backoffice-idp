import { tool } from 'ai'
import { z } from 'zod'
import prisma from '@/lib/prisma'

// ─── HERRAMIENTAS DE LECTURA (se ejecutan automáticamente) ────────────────────

export const readTools = {
  listarDocumentos: tool({
    description: 'Lista documentos de la plataforma con filtros opcionales. Devuelve id, tipo, estado, proveedor, importe, fecha y discrepancias.',
    inputSchema: z.object({
      status: z.enum(['PENDING', 'AUTO_APPROVED', 'NEEDS_REVIEW', 'APPROVED', 'REJECTED', 'EXPORTED']).optional().describe('Filtrar por estado'),
      docType: z.enum(['INVOICE', 'DELIVERY_NOTE', 'RETURN']).optional().describe('Filtrar por tipo de documento'),
      supplierName: z.string().optional().describe('Filtrar por nombre de proveedor (búsqueda parcial)'),
      limit: z.number().min(1).max(50).default(20).describe('Número máximo de resultados'),
    }),
    execute: async ({ status, docType, supplierName, limit }) => {
      const docs = await prisma.document.findMany({
        where: {
          ...(status ? { status } : {}),
          ...(docType ? { docType } : {}),
          ...(supplierName ? { supplier: { name: { contains: supplierName } } } : {}),
        },
        include: { supplier: true, purchaseOrder: true },
        orderBy: { createdAt: 'desc' },
        take: limit,
      })
      return docs.map(d => ({
        id: d.id,
        filename: d.filename,
        docType: d.docType,
        status: d.status,
        confidence: d.confidence,
        docNumber: d.docNumber,
        totalAmount: d.totalAmount,
        currency: d.currency,
        dueDate: d.dueDate,
        supplierName: d.supplier?.name ?? null,
        poNumber: d.purchaseOrder?.poNumber ?? null,
        discrepancies: d.discrepancies ? JSON.parse(d.discrepancies) : [],
        flags: d.flags ? JSON.parse(d.flags) : [],
        createdAt: d.createdAt,
      }))
    },
  }),

  verDocumento: tool({
    description: 'Obtiene todos los detalles de un documento: datos extraídos, resultado del matching, discrepancias, ítems de línea y log de auditoría.',
    inputSchema: z.object({
      id: z.string().describe('ID del documento'),
    }),
    execute: async ({ id }) => {
      const doc = await prisma.document.findUnique({
        where: { id },
        include: { supplier: true, purchaseOrder: { include: { lines: true } }, lineItems: true, auditLogs: { orderBy: { createdAt: 'desc' } } },
      })
      if (!doc) return { error: 'Documento no encontrado' }
      return {
        id: doc.id,
        filename: doc.filename,
        docType: doc.docType,
        status: doc.status,
        confidence: doc.confidence,
        docNumber: doc.docNumber,
        totalAmount: doc.totalAmount,
        currency: doc.currency,
        issueDate: doc.issueDate,
        dueDate: doc.dueDate,
        supplierName: doc.supplier?.name ?? null,
        supplierTaxId: doc.supplier?.taxId ?? null,
        poNumber: doc.purchaseOrder?.poNumber ?? null,
        extractedData: doc.extractedData ? JSON.parse(doc.extractedData) : null,
        matchingResult: doc.matchingResult ? JSON.parse(doc.matchingResult) : null,
        discrepancies: doc.discrepancies ? JSON.parse(doc.discrepancies) : [],
        flags: doc.flags ? JSON.parse(doc.flags) : [],
        notes: doc.notes,
        lineItems: doc.lineItems,
        auditLogs: doc.auditLogs.map(l => ({ action: l.action, actor: l.actor, details: l.details, createdAt: l.createdAt })),
      }
    },
  }),

  explicarDiscrepancias: tool({
    description: 'Explica en detalle por qué un documento tiene discrepancias de matching, comparando documento vs pedido de compra.',
    inputSchema: z.object({
      id: z.string().describe('ID del documento a analizar'),
    }),
    execute: async ({ id }) => {
      const doc = await prisma.document.findUnique({
        where: { id },
        include: { supplier: true, purchaseOrder: { include: { lines: true } } },
      })
      if (!doc) return { error: 'Documento no encontrado' }
      const discrepancies: string[] = doc.discrepancies ? JSON.parse(doc.discrepancies) : []
      const matchingResult = doc.matchingResult ? JSON.parse(doc.matchingResult) : null
      const flags: string[] = doc.flags ? JSON.parse(doc.flags) : []
      return {
        documentId: id,
        docType: doc.docType,
        status: doc.status,
        supplierName: doc.supplier?.name,
        poNumber: doc.purchaseOrder?.poNumber,
        matchScore: matchingResult?.matchScore ?? null,
        autoApprove: matchingResult?.autoApprove ?? false,
        discrepancies,
        flags,
        lines: matchingResult?.lines ?? [],
        summary: discrepancies.length === 0
          ? 'El documento no tiene discrepancias. Puede aprobarse automáticamente.'
          : `El documento tiene ${discrepancies.length} discrepancia(s): ${discrepancies.join('; ')}`,
      }
    },
  }),

  listarProveedores: tool({
    description: 'Lista todos los proveedores con métricas de rendimiento: total documentos, discrepancias, importe procesado.',
    inputSchema: z.object({}),
    execute: async () => {
      const suppliers = await prisma.supplier.findMany({
        include: { documents: { include: { lineItems: true } } },
      })
      return suppliers.map(s => {
        const docs = s.documents
        const totalDocs = docs.length
        const withDiscrepancies = docs.filter(d => {
          const disc: string[] = d.discrepancies ? JSON.parse(d.discrepancies) : []
          return disc.length > 0
        }).length
        const totalAmount = docs.reduce((sum, d) => sum + (d.totalAmount ?? 0), 0)
        return {
          id: s.id,
          name: s.name,
          taxId: s.taxId,
          email: s.email,
          totalDocuments: totalDocs,
          documentsWithDiscrepancies: withDiscrepancies,
          discrepancyRate: totalDocs > 0 ? Math.round((withDiscrepancies / totalDocs) * 100) : 0,
          totalAmountProcessed: Math.round(totalAmount * 100) / 100,
        }
      })
    },
  }),

  getKpis: tool({
    description: 'Devuelve los KPIs actuales de la plataforma: volumen de documentos, tasas de auto-aprobación, backlog pendiente y métricas de eficiencia.',
    inputSchema: z.object({}),
    execute: async () => {
      const [total, autoApproved, needsReview, approved, rejected, exported] = await Promise.all([
        prisma.document.count(),
        prisma.document.count({ where: { status: 'AUTO_APPROVED' } }),
        prisma.document.count({ where: { status: 'NEEDS_REVIEW' } }),
        prisma.document.count({ where: { status: 'APPROVED' } }),
        prisma.document.count({ where: { status: 'REJECTED' } }),
        prisma.document.count({ where: { status: 'EXPORTED' } }),
      ])
      const withDuplicates = await prisma.document.count({ where: { duplicateOfId: { not: null } } })
      const avgConfidence = await prisma.document.aggregate({ _avg: { confidence: true } })
      return {
        total, autoApproved, needsReview, approved, rejected, exported, withDuplicates,
        autoApprovalRate: total > 0 ? Math.round((autoApproved / total) * 100) : 0,
        avgConfidence: Math.round((avgConfidence._avg.confidence ?? 0) * 100),
        backlog: needsReview,
      }
    },
  }),

  buscarDocumentos: tool({
    description: 'Busca documentos por número de documento, número de PO o rango de importe.',
    inputSchema: z.object({
      docNumber: z.string().optional().describe('Número de factura/albarán/devolución'),
      poNumber: z.string().optional().describe('Número de pedido de compra'),
      minAmount: z.number().optional().describe('Importe mínimo en EUR'),
      maxAmount: z.number().optional().describe('Importe máximo en EUR'),
    }),
    execute: async ({ docNumber, poNumber, minAmount, maxAmount }) => {
      const docs = await prisma.document.findMany({
        where: {
          ...(docNumber ? { docNumber: { contains: docNumber } } : {}),
          ...(poNumber ? { purchaseOrder: { poNumber: { contains: poNumber } } } : {}),
          ...(minAmount !== undefined ? { totalAmount: { gte: minAmount } } : {}),
          ...(maxAmount !== undefined ? { totalAmount: { lte: maxAmount } } : {}),
        },
        include: { supplier: true, purchaseOrder: true },
        take: 20,
        orderBy: { createdAt: 'desc' },
      })
      return docs.map(d => ({
        id: d.id,
        docType: d.docType,
        status: d.status,
        docNumber: d.docNumber,
        totalAmount: d.totalAmount,
        currency: d.currency,
        supplierName: d.supplier?.name,
        poNumber: d.purchaseOrder?.poNumber,
      }))
    },
  }),

  listarAlertas: tool({
    description: 'Lista las alertas/notificaciones de la plataforma, con opción de ver solo las no leídas.',
    inputSchema: z.object({
      soloNoLeidas: z.boolean().default(false).describe('Si true, devuelve solo las no leídas'),
      limit: z.number().default(10),
    }),
    execute: async ({ soloNoLeidas, limit }) => {
      const notifications = await prisma.notification.findMany({
        where: soloNoLeidas ? { read: false } : {},
        include: { document: { select: { filename: true, docType: true } } },
        orderBy: { createdAt: 'desc' },
        take: limit,
      })
      return notifications.map(n => ({
        id: n.id,
        type: n.type,
        severity: n.severity,
        title: n.title,
        message: n.message,
        read: n.read,
        documentFilename: n.document?.filename ?? null,
        createdAt: n.createdAt,
      }))
    },
  }),
}

// ─── HERRAMIENTAS DE ACCIÓN (requieren confirmación del usuario) ───────────────

export const actionTools = {
  aprobarDocumento: tool({
    description: 'Aprueba un documento. IMPORTANTE: antes de ejecutar, muestra al usuario qué documento vas a aprobar y pide confirmación explícita.',
    inputSchema: z.object({
      id: z.string().describe('ID del documento a aprobar'),
      razon: z.string().optional().describe('Razón o comentario de aprobación'),
    }),
    // Sin execute — requiere confirmación del cliente vía /api/agent/execute
  }),

  rechazarDocumento: tool({
    description: 'Rechaza un documento. Requiere siempre una razón de rechazo. IMPORTANTE: confirma con el usuario antes de ejecutar.',
    inputSchema: z.object({
      id: z.string().describe('ID del documento a rechazar'),
      razon: z.string().describe('Razón obligatoria del rechazo'),
    }),
    // Sin execute — requiere confirmación del cliente
  }),

  exportarASap: tool({
    description: 'Exporta un documento aprobado al formato SAP (IDoc). Solo funciona con documentos en estado APPROVED o AUTO_APPROVED. Confirma con el usuario.',
    inputSchema: z.object({
      id: z.string().describe('ID del documento a exportar'),
    }),
    // Sin execute — requiere confirmación del cliente
  }),

  reprocesarDocumento: tool({
    description: 'Vuelve a procesar un documento con IA (re-clasifica y re-extrae). Útil si el procesamiento inicial fue incorrecto. Confirma con el usuario.',
    inputSchema: z.object({
      id: z.string().describe('ID del documento a reprocesar'),
    }),
    // Sin execute — requiere confirmación del cliente
  }),
}

export const allTools = { ...readTools, ...actionTools }

export const actionToolNames = Object.keys(actionTools) as Array<keyof typeof actionTools>
