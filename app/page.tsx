'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import axios from 'axios'
import Link from 'next/link'
import type { DocumentSummary, DocStatus, DocType } from '@/lib/types'
import { STATUS_LABELS, DOC_TYPE_LABELS, STATUS_COLORS } from '@/lib/types'

const TYPE_ICONS: Record<DocType, React.ReactNode> = {
  INVOICE: (
    <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2M9 12h6M9 16h4" />
    </svg>
  ),
  DELIVERY_NOTE: (
    <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
    </svg>
  ),
  RETURN: (
    <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
    </svg>
  ),
}

function StatusBadge({ status }: { status: DocStatus }) {
  const s = STATUS_COLORS[status]
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      padding: '3px 9px',
      background: s.bg, color: s.text,
      fontSize: 11, fontWeight: 600,
    }}>
      <span style={{ width: 5, height: 5, background: s.dot, flexShrink: 0 }} />
      {STATUS_LABELS[status]}
    </span>
  )
}

function ConfidenceBar({ value }: { value: number | null }) {
  if (value === null) return <span style={{ color: '#cbd5e1', fontSize: 12 }}>—</span>
  const pct = Math.round(value * 100)
  const color = pct >= 85 ? '#2563eb' : pct >= 70 ? '#3b82f6' : '#93c5fd'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ width: 52, height: 3, background: '#dbeafe' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color }} />
      </div>
      <span style={{ fontSize: 12, color: '#475569', fontWeight: 500 }}>{pct}%</span>
    </div>
  )
}

const CARD: React.CSSProperties = {
  background: '#fff',
  border: '1px solid #e2e8f0',
  padding: '20px 24px',
}

const SELECT: React.CSSProperties = {
  fontSize: 12, border: '1px solid #e2e8f0',
  padding: '6px 10px', background: '#fff', color: '#475569',
  outline: 'none', cursor: 'pointer',
}

export default function InboxPage() {
  const [docs, setDocs] = useState<DocumentSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [filterStatus, setFilterStatus] = useState<string>('')
  const [filterType, setFilterType] = useState<string>('')
  const [uploading, setUploading] = useState(false)
  const [uploadMsg, setUploadMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)

  const fetchDocs = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (filterStatus) params.set('status', filterStatus)
      if (filterType) params.set('docType', filterType)
      const { data } = await axios.get<DocumentSummary[]>(`/api/documents?${params}`)
      setDocs(data)
    } finally {
      setLoading(false)
    }
  }, [filterStatus, filterType])

  useEffect(() => { fetchDocs() }, [fetchDocs])

  async function handleUpload(files: FileList | null) {
    if (!files || files.length === 0) return
    setUploadMsg(null)
    setUploading(true)
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData()
        fd.append('file', file)
        await axios.post('/api/ingest', fd)
      }
      setUploadMsg({ type: 'ok', text: `${files.length > 1 ? files.length + ' documentos' : `"${files[0].name}"`} procesados.` })
      await fetchDocs()
    } catch (err: unknown) {
      const detail = axios.isAxiosError(err) ? (err.response?.data?.detail ?? '') : ''
      const msg = axios.isAxiosError(err) ? (err.response?.data?.error ?? err.message) : String(err)
      setUploadMsg({ type: 'err', text: detail ? `${msg}: ${detail}` : msg })
    } finally {
      setUploading(false)
    }
  }

  const needsReview  = docs.filter(d => d.status === 'NEEDS_REVIEW').length
  const autoApproved = docs.filter(d => d.status === 'AUTO_APPROVED').length
  const exported     = docs.filter(d => d.status === 'EXPORTED').length

  return (
    <div>
      {/* Page header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 20, fontWeight: 700, color: '#0f172a', margin: 0 }}>Bandeja de documentos</h1>
        <p style={{ fontSize: 13, color: '#64748b', margin: '4px 0 0' }}>
          Procesamiento inteligente con Azure Document Intelligence
        </p>
      </div>

      {/* KPI row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, marginBottom: 24, background: '#e2e8f0', border: '1px solid #e2e8f0' }}>
        {[
          { label: 'Requieren revisión', value: needsReview },
          { label: 'Auto-aprobados',     value: autoApproved },
          { label: 'Exportados a SAP',   value: exported },
        ].map(k => (
          <div key={k.label} style={{ background: '#fff', padding: '18px 24px' }}>
            <p style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.7, margin: 0 }}>{k.label}</p>
            <p style={{ fontSize: 30, fontWeight: 700, color: '#1d4ed8', margin: '6px 0 0' }}>{k.value}</p>
          </div>
        ))}
      </div>

      {/* Upload zone */}
      <div
        style={{
          ...CARD,
          borderStyle: dragOver ? 'solid' : 'dashed',
          borderColor: dragOver ? '#3b82f6' : '#cbd5e1',
          background: dragOver ? '#eff6ff' : '#fff',
          cursor: 'pointer',
          marginBottom: 20,
          textAlign: 'center',
          transition: 'border-color 0.1s, background 0.1s',
        }}
        onDragOver={e => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={e => { e.preventDefault(); setDragOver(false); handleUpload(e.dataTransfer.files) }}
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,image/jpeg,image/png,image/webp"
          multiple
          style={{ display: 'none' }}
          onChange={e => handleUpload(e.target.files)}
        />
        {uploading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '4px 0' }}>
            <svg style={{ animation: 'spin 1s linear infinite' }} width="16" height="16" viewBox="0 0 24 24" fill="none">
              <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
              <circle cx="12" cy="12" r="10" stroke="#3b82f6" strokeWidth="3" strokeDasharray="40 20" />
            </svg>
            <span style={{ fontSize: 13, fontWeight: 500, color: '#1d4ed8' }}>Procesando con Azure AI…</span>
          </div>
        ) : (
          <div style={{ padding: '4px 0' }}>
            <svg width="26" height="26" fill="none" stroke="#93c5fd" strokeWidth="1.5" viewBox="0 0 24 24" style={{ margin: '0 auto 8px', display: 'block' }}>
              <path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            <p style={{ fontSize: 13, fontWeight: 600, color: '#334155', margin: 0 }}>Arrastra documentos aquí o haz clic</p>
            <p style={{ fontSize: 11, color: '#94a3b8', margin: '3px 0 0' }}>PDF, JPEG, PNG, WEBP · Facturas, albaranes y devoluciones</p>
          </div>
        )}
      </div>

      {uploadMsg && (
        <div style={{
          marginBottom: 16, padding: '10px 14px', fontSize: 12,
          background: uploadMsg.type === 'ok' ? '#eff6ff' : '#f1f5f9',
          color: uploadMsg.type === 'ok' ? '#1e40af' : '#334155',
          border: `1px solid ${uploadMsg.type === 'ok' ? '#bfdbfe' : '#e2e8f0'}`,
        }}>
          {uploadMsg.text}
        </div>
      )}

      {/* Filters */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <select style={SELECT} value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">Todos los estados</option>
          {(Object.keys(STATUS_LABELS) as DocStatus[]).map(s => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
        </select>
        <select style={SELECT} value={filterType} onChange={e => setFilterType(e.target.value)}>
          <option value="">Todos los tipos</option>
          {(Object.keys(DOC_TYPE_LABELS) as DocType[]).map(t => (
            <option key={t} value={t}>{DOC_TYPE_LABELS[t]}</option>
          ))}
        </select>
        <button
          onClick={fetchDocs}
          style={{ fontSize: 12, color: '#3b82f6', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 500 }}
        >
          ↻ Actualizar
        </button>
        <span style={{ marginLeft: 'auto', fontSize: 12, color: '#94a3b8' }}>
          {docs.length} documento{docs.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Table */}
      <div style={{ ...CARD, padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '60px 0', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>Cargando…</div>
        ) : docs.length === 0 ? (
          <div style={{ padding: '60px 0', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
            Sin documentos. Sube uno para empezar.
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                {['Tipo', 'Archivo', 'Proveedor', 'Pedido', 'Estado', 'Confianza', 'Discrepancias', 'Fecha', ''].map(h => (
                  <th key={h} style={{
                    textAlign: 'left', padding: '10px 16px',
                    fontSize: 11, fontWeight: 600, color: '#94a3b8',
                    textTransform: 'uppercase', letterSpacing: 0.6, whiteSpace: 'nowrap',
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {docs.map((doc, i) => (
                <tr
                  key={doc.id}
                  style={{ borderBottom: i < docs.length - 1 ? '1px solid #f1f5f9' : 'none' }}
                  onMouseEnter={e => (e.currentTarget.style.background = '#f8fafc')}
                  onMouseLeave={e => (e.currentTarget.style.background = '')}
                >
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#3b82f6' }}>
                      {TYPE_ICONS[doc.docType]}
                      <span style={{ fontSize: 12, color: '#64748b' }}>{DOC_TYPE_LABELS[doc.docType]}</span>
                    </div>
                  </td>
                  <td style={{ padding: '12px 16px', maxWidth: 200 }}>
                    <p style={{ margin: 0, fontWeight: 500, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{doc.filename}</p>
                    <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>{doc.lineCount} línea{doc.lineCount !== 1 ? 's' : ''}</p>
                  </td>
                  <td style={{ padding: '12px 16px', color: '#475569' }}>
                    {doc.supplierName ?? <span style={{ color: '#cbd5e1' }}>—</span>}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    {doc.poNumber
                      ? <span style={{ fontFamily: 'monospace', fontSize: 12, background: '#eff6ff', color: '#1d4ed8', padding: '2px 7px', fontWeight: 600 }}>{doc.poNumber}</span>
                      : <span style={{ color: '#cbd5e1' }}>—</span>}
                  </td>
                  <td style={{ padding: '12px 16px' }}><StatusBadge status={doc.status} /></td>
                  <td style={{ padding: '12px 16px' }}><ConfidenceBar value={doc.confidence} /></td>
                  <td style={{ padding: '12px 16px' }}>
                    {doc.discrepancies.length > 0 ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: '#1e40af' }}>
                        <span style={{ width: 5, height: 5, background: '#3b82f6' }} />
                        {doc.discrepancies.length}
                      </span>
                    ) : (
                      <span style={{ fontSize: 12, color: '#3b82f6', fontWeight: 600 }}>✓</span>
                    )}
                  </td>
                  <td style={{ padding: '12px 16px', color: '#94a3b8', fontSize: 12, whiteSpace: 'nowrap' }}>
                    {new Date(doc.createdAt).toLocaleDateString('es-ES')}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <Link
                      href={`/review/${doc.id}`}
                      style={{
                        fontSize: 12, fontWeight: 600, color: '#1d4ed8',
                        textDecoration: 'none', padding: '5px 12px',
                        border: '1px solid #bfdbfe',
                        background: '#eff6ff',
                        display: 'inline-block',
                      }}
                    >
                      Revisar →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
