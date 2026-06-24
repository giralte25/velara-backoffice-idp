'use client'
import { useChat } from '@ai-sdk/react'
import { useState } from 'react'
import type { UIMessage, ToolInvocationUIPart } from '@ai-sdk/ui-utils'
import axios from 'axios'

const ACTION_TOOLS = new Set(['aprobarDocumento', 'rechazarDocumento', 'exportarASap', 'reprocesarDocumento'])

const ACTION_LABELS: Record<string, string> = {
  aprobarDocumento: 'Aprobar documento',
  rechazarDocumento: 'Rechazar documento',
  exportarASap: 'Exportar a SAP',
  reprocesarDocumento: 'Reprocesar con IA',
}

type ConfirmResult = { success?: boolean; error?: string; action?: string }

export default function Copilot() {
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState<Record<string, boolean>>({})
  const [confirmResults, setConfirmResults] = useState<Record<string, ConfirmResult>>({})
  const [unconfigured, setUnconfigured] = useState(false)

  const { messages, input, handleInputChange, handleSubmit, isLoading, addToolResult } = useChat({
    api: '/api/agent/chat',
    maxSteps: 10,
    streamProtocol: 'data',
    onError: (err) => {
      if (err.message?.includes('503') || err.message?.includes('Azure OpenAI')) {
        setUnconfigured(true)
      }
    },
  })

  async function handleConfirm(toolCallId: string, toolName: string, args: Record<string, string>) {
    setConfirming(prev => ({ ...prev, [toolCallId]: true }))
    try {
      const { data } = await axios.post<ConfirmResult>('/api/agent/execute', {
        action: toolName,
        documentId: args.id,
        razon: args.razon,
        toolCallId,
      })
      setConfirmResults(prev => ({ ...prev, [toolCallId]: data }))
      addToolResult({ toolCallId, result: data })
    } catch (err) {
      const msg = axios.isAxiosError(err) ? (err.response?.data?.error ?? err.message) : String(err)
      setConfirmResults(prev => ({ ...prev, [toolCallId]: { error: msg } }))
      addToolResult({ toolCallId, result: { error: msg } })
    } finally {
      setConfirming(prev => ({ ...prev, [toolCallId]: false }))
    }
  }

  function handleCancel(toolCallId: string) {
    addToolResult({ toolCallId, result: { cancelled: true, message: 'Acción cancelada por el usuario.' } })
  }

  function renderParts(msg: UIMessage) {
    if (!msg.parts?.length) {
      if (!msg.content) return null
      return (
        <div style={{
          maxWidth: '88%',
          marginLeft: msg.role === 'user' ? 'auto' : 0,
          background: msg.role === 'user' ? '#1d4ed8' : '#f1f5f9',
          color: msg.role === 'user' ? '#fff' : '#0f172a',
          padding: '8px 12px', fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap',
        }}>{msg.content}</div>
      )
    }

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {msg.parts.map((part, idx) => {
          if (part.type === 'text') {
            if (!part.text) return null
            return (
              <div key={idx} style={{
                maxWidth: '88%',
                marginLeft: msg.role === 'user' ? 'auto' : 0,
                background: msg.role === 'user' ? '#1d4ed8' : '#f1f5f9',
                color: msg.role === 'user' ? '#fff' : '#0f172a',
                padding: '8px 12px', fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap',
              }}>{part.text}</div>
            )
          }

          if (part.type === 'tool-invocation') {
            const tipPart = part as ToolInvocationUIPart
            const inv = tipPart.toolInvocation
            const isAction = ACTION_TOOLS.has(inv.toolName)

            if (!isAction) {
              if (inv.state === 'result') {
                return (
                  <div key={idx} style={{
                    background: '#f8fafc', border: '1px solid #e2e8f0',
                    padding: '8px 12px', fontSize: 11, color: '#475569',
                  }}>
                    <p style={{ margin: '0 0 4px', fontWeight: 600, color: '#1d4ed8', fontSize: 11 }}>Datos consultados</p>
                    <pre style={{ margin: 0, fontSize: 10, overflowX: 'auto', maxHeight: 140 }}>
                      {JSON.stringify('result' in inv ? inv.result : {}, null, 2)}
                    </pre>
                  </div>
                )
              }
              return null
            }

            const args = inv.args as Record<string, string>
            const alreadyConfirmed = inv.state === 'result'
            const result = confirmResults[inv.toolCallId]
            const isWaiting = confirming[inv.toolCallId]

            return (
              <div key={idx} style={{
                border: '1px solid #bfdbfe', background: '#eff6ff', padding: '12px 14px',
              }}>
                <p style={{ margin: '0 0 6px', fontWeight: 600, fontSize: 13, color: '#1e40af' }}>
                  {ACTION_LABELS[inv.toolName] ?? inv.toolName}
                </p>
                <p style={{ margin: '0 0 2px', fontSize: 12, color: '#334155' }}>
                  Documento: <strong>{args.id}</strong>
                </p>
                {args.razon && (
                  <p style={{ margin: '0 0 2px', fontSize: 12, color: '#334155' }}>Razón: {args.razon}</p>
                )}
                {alreadyConfirmed && result ? (
                  <div style={{ marginTop: 8, fontSize: 12, color: result.error ? '#dc2626' : '#16a34a' }}>
                    {result.error ? `Error: ${result.error}` : `Completado: ${result.action ?? 'OK'}`}
                  </div>
                ) : !alreadyConfirmed && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                    <button
                      onClick={() => handleConfirm(inv.toolCallId, inv.toolName, args)}
                      disabled={isWaiting}
                      style={{
                        background: isWaiting ? '#94a3b8' : '#1d4ed8', color: '#fff',
                        border: 'none', padding: '6px 14px', fontSize: 12,
                        cursor: isWaiting ? 'default' : 'pointer',
                      }}
                    >
                      {isWaiting ? 'Ejecutando…' : 'Confirmar'}
                    </button>
                    <button
                      onClick={() => handleCancel(inv.toolCallId)}
                      disabled={isWaiting}
                      style={{
                        background: 'transparent', color: '#64748b',
                        border: '1px solid #cbd5e1', padding: '6px 14px', fontSize: 12, cursor: 'pointer',
                      }}
                    >
                      Cancelar
                    </button>
                  </div>
                )}
              </div>
            )
          }

          return null
        })}
      </div>
    )
  }

  return (
    <>
      {/* Botón flotante */}
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          position: 'fixed', bottom: 28, right: 28, zIndex: 1000,
          width: 52, height: 52, background: '#1d4ed8',
          border: 'none', cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 4px 16px rgba(29,78,216,0.4)',
        }}
        title="Asistente Velara"
      >
        {open ? (
          <svg width="20" height="20" fill="none" stroke="#fff" strokeWidth="2" viewBox="0 0 24 24">
            <path d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg width="20" height="20" fill="none" stroke="#fff" strokeWidth="2" viewBox="0 0 24 24">
            <path d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
        )}
      </button>

      {/* Panel */}
      {open && (
        <div style={{
          position: 'fixed', bottom: 92, right: 28, zIndex: 999,
          width: 420, height: 580, background: '#fff',
          border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column',
          boxShadow: '0 8px 32px rgba(15,40,80,0.15)',
        }}>
          <div style={{ padding: '14px 18px', background: '#0f2850', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
            <p style={{ color: '#fff', margin: 0, fontWeight: 600, fontSize: 14 }}>Copiloto Velara</p>
            <p style={{ color: '#475569', margin: 0, fontSize: 11, marginTop: 2 }}>
              Pregunta, consulta o gestiona documentos por chat
            </p>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {unconfigured && (
              <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', padding: '10px 14px', fontSize: 12, color: '#dc2626' }}>
                Azure OpenAI no está configurado. Añade AZURE_OPENAI_ENDPOINT y AZURE_OPENAI_API_KEY en las variables de entorno.
              </div>
            )}

            {messages.length === 0 && !unconfigured && (
              <div style={{ color: '#94a3b8', fontSize: 12, textAlign: 'center', marginTop: 40 }}>
                <p style={{ margin: 0 }}>Hola, soy tu copiloto de Velara.</p>
                <p style={{ margin: '8px 0 0', fontSize: 11 }}>Ejemplos:</p>
                {[
                  '¿Cuántas facturas hay pendientes?',
                  'Muéstrame el documento con más discrepancias',
                  'Aprueba la factura FAC-2025-00321',
                ].map(ex => (
                  <p key={ex} style={{ margin: '4px 0 0', fontStyle: 'italic' }}>"{ex}"</p>
                ))}
              </div>
            )}

            {(messages as UIMessage[]).map(msg => (
              <div key={msg.id}>{renderParts(msg)}</div>
            ))}

            {isLoading && (
              <div style={{ display: 'flex', gap: 4, padding: '6px 0' }}>
                {[0, 1, 2].map(i => (
                  <div key={i} style={{
                    width: 6, height: 6, background: '#3b82f6', borderRadius: '50%',
                    animation: 'bounce 1.2s ease-in-out infinite',
                    animationDelay: `${i * 0.2}s`,
                  }} />
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            style={{ padding: '12px 14px', borderTop: '1px solid #e2e8f0', display: 'flex', gap: 8 }}
          >
            <input
              value={input}
              onChange={handleInputChange}
              placeholder="Escribe tu consulta o instrucción…"
              disabled={isLoading || unconfigured}
              style={{
                flex: 1, padding: '8px 10px', border: '1px solid #e2e8f0',
                fontSize: 13, outline: 'none', background: '#f8fafc', color: '#0f172a',
              }}
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim() || unconfigured}
              style={{
                background: '#1d4ed8', color: '#fff', border: 'none',
                padding: '8px 14px', fontSize: 12,
                cursor: isLoading ? 'default' : 'pointer',
                opacity: isLoading ? 0.7 : 1,
              }}
            >
              Enviar
            </button>
          </form>
        </div>
      )}
    </>
  )
}
