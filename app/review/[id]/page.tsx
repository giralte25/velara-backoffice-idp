'use client'

import { useState, useEffect, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import axios from 'axios'
import type { DocumentDetail, DocStatus } from '@/lib/types'
import { STATUS_LABELS, DOC_TYPE_LABELS, STATUS_COLORS } from '@/lib/types'

const LINE_STATUS: Record<string, { label: string; color: string }> = {
  OK:             { label: '✓ OK',       color: '#1d4ed8' },
  SHORT:          { label: '↓ Faltante', color: '#1e40af' },
  EXCESS:         { label: '↑ Exceso',   color: '#1e3a8a' },
  PRICE_MISMATCH: { label: '≠ Precio',   color: '#1e3a8a' },
  NOT_FOUND:      { label: '✗ No en PO', color: '#334155' },
}

const CARD: React.CSSProperties = {
  background: '#fff',
  border: '1px solid #e2e8f0',
  padding: '16px 18px',
  marginBottom: 1,
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 10px' }}>
      {children}
    </p>
  )
}

function ConfidencePill({ value }: { value?: number | null }) {
  if (value == null) return null
  const pct = Math.round(value * 100)
  return (
    <span style={{ fontSize: 10, fontWeight: 600, color: '#1d4ed8', background: '#dbeafe', padding: '1px 6px' }}>
      {pct}%
    </span>
  )
}

export default function ReviewPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [doc, setDoc] = useState<DocumentDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [notes, setNotes] = useState('')
  const [actionLoading, setActionLoading] = useState(false)
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const fetchDoc = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await axios.get<DocumentDetail>(`/api/documents/${id}`)
      setDoc(data)
      setNotes(data.notes ?? '')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { fetchDoc() }, [fetchDoc])

  async function doAction(action: 'approve' | 'reject' | 'export') {
    if (!doc) return
    setActionLoading(true)
    setActionMsg(null)
    try {
      if (action === 'approve') {
        await axios.post(`/api/documents/${id}/approve`, { actor: 'admin' })
        setActionMsg({ type: 'ok', text: 'Documento aprobado.' })
      } else if (action === 'reject') {
        await axios.post(`/api/documents/${id}/reject`, { actor: 'admin', reason: notes.trim() || 'Rechazado por revisor' })
        setActionMsg({ type: 'ok', text: 'Documento rechazado.' })
      } else {
        const { data } = await axios.post(`/api/documents/${id}/export`)
        setActionMsg({ type: 'ok', text: `Exportado a SAP (${data.idocType}).` })
      }
      await fetchDoc()
    } catch (err: unknown) {
      const msg = axios.isAxiosError(err) ? (err.response?.data?.error ?? err.message) : String(err)
      setActionMsg({ type: 'err', text: msg })
    } finally {
      setActionLoading(false)
    }
  }

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
      <span style={{ color: '#94a3b8', fontSize: 13 }}>Cargando…</span>
    </div>
  )
  if (!doc) return (
    <div style={{ textAlign: 'center', padding: 64, color: '#64748b', fontSize: 13 }}>Documento no encontrado.</div>
  )

  const matching      = doc.matchingResult
  const extracted     = doc.extractedData as Record<string, unknown> | null
  const statusColors  = STATUS_COLORS[doc.status as DocStatus]
  const canApprove    = doc.status === 'NEEDS_REVIEW' || doc.status === 'AUTO_APPROVED'
  const canReject     = doc.status === 'NEEDS_REVIEW' || doc.status === 'AUTO_APPROVED'
  const canExport     = doc.status === 'APPROVED' || doc.status === 'AUTO_APPROVED'
  const docDataUrl    = doc.fileBase64 ? `data:${doc.mimeType};base64,${doc.fileBase64}` : null

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            onClick={() => router.push('/')}
            style={{ fontSize: 12, color: '#64748b', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 500, padding: 0 }}
          >
            ← Bandeja
          </button>
          <span style={{ color: '#e2e8f0' }}>/</span>
          <span style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {doc.filename}
          </span>
        </div>
        <span style={{
          display: 'inline-flex', alignItems: 'center', gap: 5,
          padding: '4px 10px',
          background: statusColors.bg, color: statusColors.text,
          fontSize: 11, fontWeight: 600,
        }}>
          <span style={{ width: 5, height: 5, background: statusColors.dot }} />
          {STATUS_LABELS[doc.status as DocStatus]}
        </span>
      </div>

      {/* Two-column layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 400px', gap: 1, background: '#e2e8f0', alignItems: 'start' }}>

        {/* LEFT: document preview */}
        <div style={{
          background: '#fff',
          border: '1px solid #e2e8f0',
          display: 'flex', flexDirection: 'column',
          height: 'calc(100vh - 150px)',
        }}>
          <div style={{
            padding: '10px 16px', borderBottom: '1px solid #f1f5f9',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          }}>
            <p style={{ fontSize: 12, fontWeight: 600, color: '#334155', margin: 0 }}>Vista previa</p>
            <span style={{ fontSize: 11, color: '#94a3b8' }}>{DOC_TYPE_LABELS[doc.docType as keyof typeof DOC_TYPE_LABELS]}</span>
          </div>
          <div style={{ flex: 1, overflow: 'auto', background: '#f8fafc', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: 12 }}>
            {docDataUrl ? (
              doc.mimeType === 'application/pdf' ? (
                <iframe src={docDataUrl} style={{ width: '100%', height: '100%', border: 'none' }} title="PDF" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={docDataUrl} alt="Documento" style={{ maxWidth: '100%' }} />
              )
            ) : (
              <div style={{ textAlign: 'center', paddingTop: 80, color: '#cbd5e1', fontSize: 12 }}>Sin vista previa</div>
            )}
          </div>
        </div>

        {/* RIGHT: stacked panels */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 0, height: 'calc(100vh - 150px)', overflowY: 'auto', background: '#f0f4f8' }}>

          {/* Classification */}
          <div style={CARD}>
            <SectionLabel>Clasificación IA</SectionLabel>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <p style={{ fontSize: 10, color: '#94a3b8', margin: '0 0 2px' }}>Tipo</p>
                <p style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', margin: 0 }}>{DOC_TYPE_LABELS[doc.docType as keyof typeof DOC_TYPE_LABELS]}</p>
              </div>
              <div>
                <p style={{ fontSize: 10, color: '#94a3b8', margin: '0 0 4px' }}>Confianza</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ flex: 1, height: 3, background: '#dbeafe' }}>
                    <div style={{
                      width: `${Math.round((doc.confidence ?? 0) * 100)}%`,
                      height: '100%',
                      background: '#1d4ed8',
                    }} />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>{Math.round((doc.confidence ?? 0) * 100)}%</span>
                </div>
              </div>
              {doc.supplierName && (
                <div>
                  <p style={{ fontSize: 10, color: '#94a3b8', margin: '0 0 2px' }}>Proveedor</p>
                  <p style={{ fontSize: 13, fontWeight: 500, color: '#0f172a', margin: 0 }}>{doc.supplierName}</p>
                </div>
              )}
              {doc.poNumber && (
                <div>
                  <p style={{ fontSize: 10, color: '#94a3b8', margin: '0 0 2px' }}>Pedido</p>
                  <span style={{ fontFamily: 'monospace', fontSize: 12, background: '#eff6ff', color: '#1d4ed8', padding: '2px 7px', fontWeight: 600 }}>
                    {doc.poNumber}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Discrepancies */}
          {doc.discrepancies.length > 0 && (
            <div style={{ ...CARD, background: '#eff6ff', border: '1px solid #bfdbfe' }}>
              <SectionLabel>Discrepancias ({doc.discrepancies.length})</SectionLabel>
              <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 5 }}>
                {doc.discrepancies.map((d, i) => (
                  <li key={i} style={{ display: 'flex', gap: 7, fontSize: 12, color: '#1e40af' }}>
                    <span style={{ flexShrink: 0, marginTop: 1 }}>·</span>
                    {d}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Matching */}
          {matching && matching.lines.length > 0 && (
            <div style={CARD}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <SectionLabel>Matching vs Pedido</SectionLabel>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ width: 44, height: 3, background: '#dbeafe' }}>
                    <div style={{ width: `${Math.round(matching.matchScore * 100)}%`, height: '100%', background: '#1d4ed8' }} />
                  </div>
                  <span style={{ fontSize: 11, color: '#1d4ed8', fontWeight: 600 }}>{Math.round(matching.matchScore * 100)}%</span>
                </div>
              </div>
              <div style={{ fontSize: 11 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 3fr 1fr 1fr 2fr', gap: 4, padding: '0 2px 5px', color: '#94a3b8', fontWeight: 600, borderBottom: '1px solid #f1f5f9', marginBottom: 3 }}>
                  <span>SKU</span><span>Descripción</span>
                  <span style={{ textAlign: 'right' }}>PO</span>
                  <span style={{ textAlign: 'right' }}>Doc.</span>
                  <span style={{ textAlign: 'right' }}>Estado</span>
                </div>
                {matching.lines.map((l, i) => {
                  const ls = LINE_STATUS[l.status] ?? { label: l.status, color: '#64748b' }
                  return (
                    <div key={i} style={{
                      display: 'grid', gridTemplateColumns: '2fr 3fr 1fr 1fr 2fr', gap: 4,
                      padding: '4px 2px',
                      background: l.status !== 'OK' ? '#f8fafc' : undefined,
                    }}>
                      <span style={{ fontFamily: 'monospace', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.sku ?? '—'}</span>
                      <span style={{ color: '#334155', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.description}</span>
                      <span style={{ textAlign: 'right', color: '#64748b' }}>{l.poQuantity ?? '—'}</span>
                      <span style={{ textAlign: 'right', color: '#0f172a', fontWeight: 600 }}>{l.docQuantity}</span>
                      <span style={{ textAlign: 'right', fontWeight: 700, color: ls.color }}>{ls.label}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Extracted data */}
          {extracted && (
            <div style={CARD}>
              <SectionLabel>Datos extraídos</SectionLabel>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: doc.lineItems.length > 0 ? 14 : 0 }}>
                {Object.entries(extracted)
                  .filter(([k]) => k !== 'lines' && k !== 'supplier' && k !== 'buyer' && k !== 'overallConfidence')
                  .map(([k, v]) => (
                    <div key={k}>
                      <p style={{ fontSize: 10, color: '#94a3b8', margin: '0 0 1px', textTransform: 'capitalize' }}>
                        {k.replace(/([A-Z])/g, ' $1').trim()}
                      </p>
                      <p style={{ fontSize: 12, fontWeight: 500, color: '#0f172a', margin: 0 }}>{String(v ?? '—')}</p>
                    </div>
                  ))}
              </div>

              {doc.lineItems.length > 0 && (
                <>
                  <p style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.8, margin: '0 0 6px', borderTop: '1px solid #f1f5f9', paddingTop: 12 }}>
                    Líneas de detalle
                  </p>
                  <div style={{ fontSize: 11 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 3fr 1fr 2fr 2fr 1fr', gap: 4, padding: '0 2px 4px', color: '#94a3b8', fontWeight: 600, borderBottom: '1px solid #f1f5f9', marginBottom: 3 }}>
                      <span>SKU</span><span>Descripción</span>
                      <span style={{ textAlign: 'right' }}>Cant.</span>
                      <span style={{ textAlign: 'right' }}>P. Unit.</span>
                      <span style={{ textAlign: 'right' }}>Total</span>
                      <span style={{ textAlign: 'center' }}>Conf.</span>
                    </div>
                    {doc.lineItems.map(l => (
                      <div key={l.id} style={{ display: 'grid', gridTemplateColumns: '2fr 3fr 1fr 2fr 2fr 1fr', gap: 4, padding: '3px 2px' }}>
                        <span style={{ fontFamily: 'monospace', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.sku ?? '—'}</span>
                        <span style={{ color: '#334155', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.description}</span>
                        <span style={{ textAlign: 'right', color: '#0f172a', fontWeight: 600 }}>{l.quantity}</span>
                        <span style={{ textAlign: 'right', color: '#64748b' }}>{l.unitPrice != null ? `${l.unitPrice} €` : '—'}</span>
                        <span style={{ textAlign: 'right', color: '#0f172a', fontWeight: 600 }}>{l.total != null ? `${l.total} €` : '—'}</span>
                        <span style={{ textAlign: 'center' }}><ConfidencePill value={l.confidence} /></span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Actions */}
          <div style={CARD}>
            <SectionLabel>Decisión</SectionLabel>
            <textarea
              style={{
                width: '100%', fontSize: 12, border: '1px solid #e2e8f0',
                padding: '8px 10px', color: '#334155', resize: 'none', outline: 'none',
                fontFamily: 'inherit', background: '#f8fafc', boxSizing: 'border-box',
              }}
              rows={2}
              placeholder="Nota opcional…"
              value={notes}
              onChange={e => setNotes(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              {canApprove && (
                <button
                  onClick={() => doAction('approve')}
                  disabled={actionLoading}
                  style={{
                    flex: 1, padding: '9px 12px', border: 'none', cursor: 'pointer',
                    background: '#1d4ed8', color: '#fff', fontSize: 12, fontWeight: 600,
                    opacity: actionLoading ? 0.6 : 1,
                  }}
                >
                  ✓ Aprobar
                </button>
              )}
              {canReject && (
                <button
                  onClick={() => doAction('reject')}
                  disabled={actionLoading}
                  style={{
                    flex: 1, padding: '9px 12px', cursor: 'pointer',
                    background: '#f8fafc', color: '#334155',
                    fontSize: 12, fontWeight: 600, opacity: actionLoading ? 0.6 : 1,
                    border: '1px solid #e2e8f0',
                  }}
                >
                  ✗ Rechazar
                </button>
              )}
              {canExport && (
                <button
                  onClick={() => doAction('export')}
                  disabled={actionLoading}
                  style={{
                    flex: 1, padding: '9px 12px', border: 'none', cursor: 'pointer',
                    background: '#0f2850', color: '#93c5fd',
                    fontSize: 12, fontWeight: 600, opacity: actionLoading ? 0.6 : 1,
                  }}
                >
                  → SAP
                </button>
              )}
            </div>
            {actionMsg && (
              <div style={{
                marginTop: 8, padding: '8px 10px', fontSize: 12,
                background: '#eff6ff', color: '#1e40af',
                border: '1px solid #bfdbfe',
              }}>
                {actionMsg.text}
              </div>
            )}
          </div>

          {/* Audit log */}
          {doc.auditLogs.length > 0 && (
            <div style={CARD}>
              <SectionLabel>Auditoría</SectionLabel>
              <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 7 }}>
                {doc.auditLogs.map((log, i) => (
                  <li key={log.id} style={{ display: 'flex', gap: 9 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <div style={{ width: 6, height: 6, background: i === 0 ? '#1d4ed8' : '#cbd5e1', flexShrink: 0, marginTop: 2 }} />
                      {i < doc.auditLogs.length - 1 && <div style={{ width: 1, flex: 1, background: '#e2e8f0', marginTop: 3 }} />}
                    </div>
                    <div style={{ paddingBottom: 6 }}>
                      <span style={{ fontSize: 12, fontWeight: 600, color: '#334155' }}>{log.action}</span>
                      <span style={{ fontSize: 11, color: '#94a3b8' }}> · {log.actor} · {new Date(log.createdAt).toLocaleString('es-ES')}</span>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
