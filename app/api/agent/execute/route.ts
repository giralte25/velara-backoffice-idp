import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { buildSapPayload } from '@/lib/sap/export'
import { classifyDocument, extractDocument } from '@/lib/ai/extract'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * Ejecuta acciones confirmadas por el usuario desde el copiloto.
 * Body: { action, documentId, razon?, toolCallId }
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session || session.user?.role === 'Lector') {
      return NextResponse.json({ error: 'No autorizado. Permisos insuficientes.' }, { status: 403 })
    }

    const { action, documentId, razon, toolCallId } = await req.json()

    if (!action || !documentId) {
      return NextResponse.json({ error: 'action y documentId son requeridos' }, { status: 400 })
    }

    const doc = await prisma.document.findUnique({
      where: { id: documentId },
      include: { supplier: true },
    })
    if (!doc) return NextResponse.json({ error: 'Documento no encontrado' }, { status: 404 })

    switch (action) {
      case 'aprobarDocumento': {
        if (!['NEEDS_REVIEW', 'AUTO_APPROVED', 'PENDING'].includes(doc.status)) {
          return NextResponse.json({ error: `No se puede aprobar un documento en estado ${doc.status}` }, { status: 422 })
        }
        await prisma.document.update({
          where: { id: documentId },
          data: {
            status: 'APPROVED',
            notes: razon ?? doc.notes,
            auditLogs: { create: { action: 'APPROVED', actor: 'copilot', details: JSON.stringify({ razon, toolCallId }) } },
          },
        })
        // Crear notificación de aprobación
        await prisma.notification.create({
          data: {
            type: 'EXPORT_READY',
            severity: 'info',
            title: 'Documento aprobado',
            message: `${doc.docType} "${doc.filename}" aprobado vía copiloto. Listo para exportar a SAP.`,
            documentId,
          },
        })
        return NextResponse.json({ success: true, action: 'approved', documentId, filename: doc.filename })
      }

      case 'rechazarDocumento': {
        if (['REJECTED', 'EXPORTED'].includes(doc.status)) {
          return NextResponse.json({ error: `No se puede rechazar un documento en estado ${doc.status}` }, { status: 422 })
        }
        await prisma.document.update({
          where: { id: documentId },
          data: {
            status: 'REJECTED',
            notes: razon,
            auditLogs: { create: { action: 'REJECTED', actor: 'copilot', details: JSON.stringify({ razon, toolCallId }) } },
          },
        })
        return NextResponse.json({ success: true, action: 'rejected', documentId, filename: doc.filename })
      }

      case 'exportarASap': {
        if (!['APPROVED', 'AUTO_APPROVED'].includes(doc.status)) {
          return NextResponse.json({ error: `Solo se pueden exportar documentos APPROVED o AUTO_APPROVED. Estado actual: ${doc.status}` }, { status: 422 })
        }
        const extracted = doc.extractedData ? JSON.parse(doc.extractedData) : {}
        const matching = doc.matchingResult ? JSON.parse(doc.matchingResult) : { poNumber: null }
        const payload = buildSapPayload(documentId, doc.docType, extracted, matching)
        await prisma.document.update({
          where: { id: documentId },
          data: {
            status: 'EXPORTED',
            auditLogs: { create: { action: 'EXPORTED', actor: 'copilot', details: JSON.stringify({ sapPayload: payload, toolCallId }) } },
          },
        })
        return NextResponse.json({ success: true, action: 'exported', documentId, filename: doc.filename, sapPayload: payload })
      }

      case 'reprocesarDocumento': {
        if (!doc.fileBase64 || !doc.mimeType) {
          return NextResponse.json({ error: 'No hay archivo almacenado para reprocesar' }, { status: 422 })
        }
        const classification = await classifyDocument(doc.fileBase64, doc.mimeType, doc.filename)
        const extracted = await extractDocument(doc.fileBase64, doc.mimeType, classification.docType)
        await prisma.document.update({
          where: { id: documentId },
          data: {
            docType: classification.docType,
            confidence: classification.confidence,
            extractedData: JSON.stringify(extracted),
            status: 'NEEDS_REVIEW',
            auditLogs: { create: { action: 'REPROCESSED', actor: 'copilot', details: JSON.stringify({ classification, toolCallId }) } },
          },
        })
        return NextResponse.json({ success: true, action: 'reprocessed', documentId, newDocType: classification.docType, confidence: classification.confidence })
      }

      default:
        return NextResponse.json({ error: `Acción desconocida: ${action}` }, { status: 400 })
    }
  } catch (err) {
    console.error('[agent/execute]', err)
    return NextResponse.json({ error: 'Error ejecutando acción', detail: String(err) }, { status: 500 })
  }
}
