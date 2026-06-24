'use client'

import { useState, useEffect, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import axios from 'axios'
import type { DocumentDetail, DocStatus } from '@/lib/types'
import { STATUS_LABELS, DOC_TYPE_LABELS, STATUS_COLORS } from '@/lib/types'

const LINE_STATUS: Record<string, { label: string; color: string; bg: string }> = {
  OK:             { label: '✓ OK',       color: 'text-emerald-700', bg: 'bg-emerald-50' },
  SHORT:          { label: '↓ Faltante', color: 'text-rose-700', bg: 'bg-rose-50' },
  EXCESS:         { label: '↑ Exceso',   color: 'text-amber-700', bg: 'bg-amber-50' },
  PRICE_MISMATCH: { label: '≠ Precio',   color: 'text-rose-700', bg: 'bg-rose-50' },
  NOT_FOUND:      { label: '✗ No en PO', color: 'text-slate-600', bg: 'bg-slate-100' },
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.1em] mb-3 m-0">
      {children}
    </p>
  )
}

function ConfidencePill({ value }: { value?: number | null }) {
  if (value == null) return null
  const pct = Math.round(value * 100)
  const colorClass = pct >= 85 ? 'text-blue-700 bg-blue-50 border-blue-200' : pct >= 70 ? 'text-amber-700 bg-amber-50 border-amber-200' : 'text-rose-700 bg-rose-50 border-rose-200'
  return (
    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${colorClass}`}>
      {pct}%
    </span>
  )
}

export default function ReviewPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { data: session } = useSession()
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
    <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
      <svg className="animate-spin w-8 h-8 text-blue-400" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
        <path className="text-blue-600" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
      </svg>
      <span className="text-sm font-semibold text-slate-400">Cargando documento...</span>
    </div>
  )
  if (!doc) return (
    <div className="text-center py-20 text-slate-500 font-medium text-sm">Documento no encontrado.</div>
  )

  const matching      = doc.matchingResult
  const extracted     = doc.extractedData as Record<string, unknown> | null
  const statusColors  = STATUS_COLORS[doc.status as DocStatus]
  const canApprove    = doc.status === 'NEEDS_REVIEW' || doc.status === 'AUTO_APPROVED'
  const canReject     = doc.status === 'NEEDS_REVIEW' || doc.status === 'AUTO_APPROVED'
  const canExport     = doc.status === 'APPROVED' || doc.status === 'AUTO_APPROVED'
  const docDataUrl    = doc.fileBase64 ? `data:${doc.mimeType};base64,${doc.fileBase64}` : null

  return (
    <div className="animate-in fade-in duration-500 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/')}
            className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-blue-600 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7"/></svg>
            Bandeja
          </button>
          <span className="text-slate-300">/</span>
          <span className="text-sm font-extrabold text-slate-900 truncate max-w-[320px]">
            {doc.filename}
          </span>
        </div>
        <span 
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider border"
          style={{ background: statusColors.bg, color: statusColors.text, borderColor: `${statusColors.dot}30` }}
        >
          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: statusColors.dot }} />
          {STATUS_LABELS[doc.status as DocStatus]}
        </span>
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_420px] gap-6 items-start">
        
        {/* LEFT: document preview */}
        <div className="glass-card flex flex-col h-[calc(100vh-140px)] sticky top-6 overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between bg-white/50">
            <p className="text-xs font-bold text-slate-700 m-0">Vista Previa Original</p>
            <span className="text-[11px] font-semibold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">{DOC_TYPE_LABELS[doc.docType as keyof typeof DOC_TYPE_LABELS]}</span>
          </div>
          <div className="flex-1 overflow-auto bg-slate-100/50 flex items-start justify-center p-4">
            {docDataUrl ? (
              doc.mimeType === 'application/pdf' ? (
                <iframe src={docDataUrl} className="w-full h-full border-0 rounded-lg shadow-sm bg-white" title="PDF" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={docDataUrl} alt="Documento" className="max-w-full rounded-lg shadow-sm" />
              )
            ) : (
              <div className="text-center pt-20 text-slate-300 text-xs font-medium">Sin vista previa disponible</div>
            )}
          </div>
        </div>

        {/* RIGHT: stacked panels */}
        <div className="flex flex-col gap-4">

          {/* Classification */}
          <div className="glass-card p-5">
            <SectionLabel>Clasificación IA</SectionLabel>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-[10px] text-slate-400 mb-1 font-semibold">Tipo</p>
                <p className="text-sm font-bold text-slate-900 m-0">{DOC_TYPE_LABELS[doc.docType as keyof typeof DOC_TYPE_LABELS]}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 mb-1 font-semibold">Confianza</p>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1.5 bg-blue-100 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-blue-600 rounded-full"
                      style={{ width: `${Math.round((doc.confidence ?? 0) * 100)}%` }} 
                    />
                  </div>
                  <span className="text-sm font-extrabold text-slate-900">{Math.round((doc.confidence ?? 0) * 100)}%</span>
                </div>
              </div>
              {doc.supplierName && (
                <div>
                  <p className="text-[10px] text-slate-400 mb-1 font-semibold">Proveedor</p>
                  <p className="text-[13px] font-bold text-slate-800 m-0">{doc.supplierName}</p>
                </div>
              )}
              {doc.poNumber && (
                <div>
                  <p className="text-[10px] text-slate-400 mb-1 font-semibold">Pedido (PO)</p>
                  <span className="font-mono text-xs bg-indigo-50 text-indigo-700 border border-indigo-100 px-2 py-0.5 rounded-md font-bold">
                    {doc.poNumber}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Discrepancies */}
          {doc.discrepancies.length > 0 && (
            <div className="glass-card p-5 bg-rose-50/50 border-rose-200">
              <SectionLabel>Discrepancias ({doc.discrepancies.length})</SectionLabel>
              <ul className="m-0 p-0 list-none flex flex-col gap-2">
                {doc.discrepancies.map((d, i) => (
                  <li key={i} className="flex gap-2 text-xs font-semibold text-rose-700 bg-white/60 p-2 rounded-lg border border-rose-100">
                    <span className="shrink-0 mt-0.5"><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg></span>
                    {d}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Matching */}
          {matching && matching.lines.length > 0 && (
            <div className="glass-card p-5">
              <div className="flex items-center justify-between mb-3">
                <SectionLabel>Matching vs Pedido</SectionLabel>
                <div className="flex items-center gap-2">
                  <div className="w-12 h-1.5 bg-blue-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full" style={{ width: `${Math.round(matching.matchScore * 100)}%` }} />
                  </div>
                  <span className="text-[11px] text-blue-700 font-extrabold">{Math.round(matching.matchScore * 100)}%</span>
                </div>
              </div>
              <div className="text-[11px]">
                <div className="grid grid-cols-[2fr_3fr_1fr_1fr_2fr] gap-2 px-2 pb-2 text-slate-400 font-bold border-b border-slate-100 mb-2 uppercase tracking-wide">
                  <span>SKU</span><span>Descripción</span>
                  <span className="text-right">PO</span>
                  <span className="text-right">Doc</span>
                  <span className="text-right">Estado</span>
                </div>
                {matching.lines.map((l, i) => {
                  const ls = LINE_STATUS[l.status] ?? { label: l.status, color: 'text-slate-600', bg: 'bg-slate-100' }
                  return (
                    <div key={i} className={`grid grid-cols-[2fr_3fr_1fr_1fr_2fr] gap-2 px-2 py-1.5 items-center rounded-md ${l.status !== 'OK' ? ls.bg : ''}`}>
                      <span className="font-mono text-slate-500 truncate">{l.sku ?? '—'}</span>
                      <span className="text-slate-700 font-medium truncate" title={l.description}>{l.description}</span>
                      <span className="text-right text-slate-500 font-medium">{l.poQuantity ?? '—'}</span>
                      <span className="text-right text-slate-900 font-bold">{l.docQuantity}</span>
                      <span className={`text-right font-extrabold ${ls.color}`}>{ls.label}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Extracted data */}
          {extracted && (
            <div className="glass-card p-5">
              <SectionLabel>Datos extraídos</SectionLabel>
              <div className={`grid grid-cols-2 gap-4 ${doc.lineItems.length > 0 ? 'mb-5' : ''}`}>
                {Object.entries(extracted)
                  .filter(([k]) => k !== 'lines' && k !== 'supplier' && k !== 'buyer' && k !== 'overallConfidence')
                  .map(([k, v]) => (
                    <div key={k} className="bg-slate-50/50 p-2.5 rounded-lg border border-slate-100">
                      <p className="text-[10px] font-semibold text-slate-400 mb-1 capitalize">
                        {k.replace(/([A-Z])/g, ' $1').trim()}
                      </p>
                      <p className="text-xs font-bold text-slate-900 m-0 truncate" title={String(v ?? '—')}>{String(v ?? '—')}</p>
                    </div>
                  ))}
              </div>

              {doc.lineItems.length > 0 && (
                <>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.1em] mb-2 border-t border-slate-100 pt-4">
                    Líneas de detalle
                  </p>
                  <div className="text-[11px]">
                    <div className="grid grid-cols-[2fr_3fr_1fr_2fr_2fr_1fr] gap-2 px-2 pb-2 text-slate-400 font-bold border-b border-slate-100 mb-2 uppercase tracking-wide">
                      <span>SKU</span><span>Descripción</span>
                      <span className="text-right">Cant.</span>
                      <span className="text-right">P. Unit.</span>
                      <span className="text-right">Total</span>
                      <span className="text-center">Conf.</span>
                    </div>
                    {doc.lineItems.map(l => (
                      <div key={l.id} className="grid grid-cols-[2fr_3fr_1fr_2fr_2fr_1fr] gap-2 px-2 py-1.5 items-center hover:bg-slate-50 rounded-md transition-colors">
                        <span className="font-mono text-slate-500 truncate">{l.sku ?? '—'}</span>
                        <span className="text-slate-700 font-medium truncate" title={l.description}>{l.description}</span>
                        <span className="text-right text-slate-900 font-bold">{l.quantity}</span>
                        <span className="text-right text-slate-500">{l.unitPrice != null ? `${l.unitPrice} €` : '—'}</span>
                        <span className="text-right text-slate-900 font-bold">{l.total != null ? `${l.total} €` : '—'}</span>
                        <span className="text-center"><ConfidencePill value={l.confidence} /></span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="glass-card p-5">
            <SectionLabel>Decisión Humana</SectionLabel>
            
            {session?.user?.role === 'Lector' ? (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-center">
                <svg className="w-6 h-6 text-slate-400 mx-auto mb-2" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>
                <p className="text-xs font-bold text-slate-600 m-0">Acceso de Solo Lectura</p>
                <p className="text-[11px] text-slate-400 m-0 mt-1">No tienes permisos para aprobar o rechazar documentos.</p>
              </div>
            ) : (
              <>
                <textarea
                  className="w-full text-xs border border-slate-200 rounded-lg p-3 text-slate-700 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all resize-none shadow-inner"
                  rows={2}
                  placeholder="Añadir una nota de revisión (opcional)…"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                />
                <div className="flex gap-3 mt-4">
                  {canApprove && (
                    <button
                      onClick={() => doAction('approve')}
                      disabled={actionLoading}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-500/20 disabled:opacity-50 transition-all active:scale-95"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"/></svg>
                      Aprobar
                    </button>
                  )}
                  {canReject && (
                    <button
                      onClick={() => doAction('reject')}
                      disabled={actionLoading}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-rose-600 hover:border-rose-200 text-xs font-bold shadow-sm disabled:opacity-50 transition-all active:scale-95"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
                      Rechazar
                    </button>
                  )}
                  {canExport && (
                    <button
                      onClick={() => doAction('export')}
                      disabled={actionLoading}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-slate-900 hover:bg-black text-white text-xs font-bold shadow-md disabled:opacity-50 transition-all active:scale-95"
                    >
                      <svg className="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
                      Enviar a SAP
                    </button>
                  )}
                </div>
                {actionMsg && (
                  <div className={`mt-4 p-3 text-xs font-bold rounded-lg border flex items-center gap-2 animate-in fade-in slide-in-from-top-1
                    ${actionMsg.type === 'ok' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                    <div className={`w-1.5 h-1.5 rounded-full ${actionMsg.type === 'ok' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                    {actionMsg.text}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Audit log */}
          {doc.auditLogs.length > 0 && (
            <div className="glass-card p-5">
              <SectionLabel>Auditoría</SectionLabel>
              <div className="relative pl-3 border-l-2 border-slate-100 space-y-4">
                {doc.auditLogs.map((log, i) => (
                  <div key={log.id} className="relative">
                    <div className={`absolute -left-[17px] top-1 w-2.5 h-2.5 rounded-full border-2 border-white ${i === 0 ? 'bg-blue-500' : 'bg-slate-300'}`} />
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-slate-800">{log.action}</span>
                      <span className="text-[10px] font-medium text-slate-400 mt-0.5">
                        {log.actor} · {new Date(log.createdAt).toLocaleString('es-ES')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
