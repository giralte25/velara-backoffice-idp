import { streamText, stepCountIs } from 'ai'
import { NextRequest } from 'next/server'
import { getAzureModel } from '@/lib/ai/client'
import { allTools } from '@/lib/agent/tools'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const SYSTEM_PROMPT = `Eres el copiloto de Velara Group, un asistente inteligente integrado en la plataforma de procesamiento de documentos administrativos (IDP).

## Tu rol
Ayudas al equipo de back-office a gestionar facturas de proveedores, albaranes de entrega y devoluciones. Puedes consultar datos, explicar situaciones y ejecutar acciones (con confirmación del usuario).

## La plataforma
- Recibe documentos (PDF/imagen) y los procesa con Azure Document Intelligence
- Clasifica automáticamente: INVOICE (factura), DELIVERY_NOTE (albarán), RETURN (devolución)
- Hace matching 3-way: documento vs pedido de compra (PO) vs datos del proveedor
- Estados posibles: PENDING → AUTO_APPROVED (sin discrepancias) o NEEDS_REVIEW (con discrepancias) → APPROVED/REJECTED → EXPORTED (SAP)

## Cómo usar las herramientas
- Para consultas: usa las herramientas de lectura directamente y presenta los datos de forma clara
- Para ACCIONES (aprobar, rechazar, exportar, reprocesar): SIEMPRE describe al usuario qué vas a hacer y pide confirmación antes de llamar a la herramienta de acción. El sistema mostrará una tarjeta de confirmación al usuario.
- Cuando el usuario confirme, la plataforma ejecutará la acción automáticamente

## Métricas y discrepancias
- matchScore 0-1: qué tan bien encaja el documento con el pedido
- autoApprove: true si el sistema puede aprobar sin revisión humana
- Discrepancias comunes: SHORT (cantidad corta), EXCESS (exceso), PRICE_MISMATCH (precio diferente), NOT_FOUND (línea no en pedido)

## Tono
Profesional, conciso y orientado a resolver problemas. Responde siempre en español. Cuando presentes listas de documentos o datos, usa formato estructurado y claro.`

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return new Response(JSON.stringify({ error: 'No autorizado' }), { status: 401, headers: { 'Content-Type': 'application/json' } })
  }

  let messages
  try {
    const body = await req.json()
    messages = body.messages
  } catch {
    return new Response('Bad request', { status: 400 })
  }

  if (!process.env.AZURE_OPENAI_ENDPOINT || !process.env.AZURE_OPENAI_API_KEY) {
    return new Response(
      JSON.stringify({ error: 'Azure OpenAI no configurado. Añade AZURE_OPENAI_ENDPOINT y AZURE_OPENAI_API_KEY.' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    )
  }

  const model = getAzureModel()

  const result = streamText({
    model,
    system: SYSTEM_PROMPT,
    messages,
    tools: allTools,
    stopWhen: stepCountIs(8),
  })

  return result.toUIMessageStreamResponse()
}
