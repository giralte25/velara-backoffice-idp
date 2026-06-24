'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import axios from 'axios'
import Link from 'next/link'
import type { DocumentSummary, DocStatus, DocType } from '@/lib/types'
import { STATUS_LABELS, DOC_TYPE_LABELS, STATUS_COLORS } from '@/lib/types'

const TYPE_ICONS: Record<DocType, React.ReactNode> = {
  INVOICE: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2M9 12h6M9 16h4" />
    </svg>
  ),
  DELIVERY_NOTE: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
    </svg>
  ),
  RETURN: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
    </svg>
  ),
}

function StatusBadge({ status }: { status: DocStatus }) {
  const s = STATUS_COLORS[status]
  return (
    <span 
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider border"
      style={{ background: s.bg, color: s.text, borderColor: `${s.dot}30` }}
    >
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: s.dot }} />
      {STATUS_LABELS[status]}
    </span>
  )
}

function ConfidenceBar({ value }: { value: number | null }) {
  if (value === null) return <span className="text-slate-300 text-xs font-medium">—</span>
  const pct = Math.round(value * 100)
  const colorClass = pct >= 85 ? 'bg-blue-600' : pct >= 70 ? 'bg-blue-400' : 'bg-blue-300'
  return (
    <div className="flex items-center gap-2">
      <div className="w-14 h-1.5 bg-blue-100 rounded-full overflow-hidden">
        <div className={`h-full ${colorClass} rounded-full transition-all duration-1000 ease-out`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-slate-600 font-semibold">{pct}%</span>
    </div>
  )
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
      setUploadMsg({ type: 'ok', text: `${files.length > 1 ? files.length + ' documentos' : `"${files[0].name}"`} procesados exitosamente.` })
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
    <div className="animate-in fade-in duration-500">
      {/* Page header */}
      <div className="mb-8">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 m-0">Bandeja de documentos</h1>
        <p className="text-sm font-medium text-slate-500 mt-1">
          Procesamiento inteligente con Azure Document Intelligence
        </p>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        {[
          { label: 'Requieren revisión', value: needsReview, color: 'text-amber-600', bg: 'bg-amber-500/10' },
          { label: 'Auto-aprobados',     value: autoApproved, color: 'text-emerald-600', bg: 'bg-emerald-500/10' },
          { label: 'Exportados a SAP',   value: exported, color: 'text-blue-600', bg: 'bg-blue-500/10' },
        ].map(k => (
          <div key={k.label} className="glass-card p-5 relative overflow-hidden group hover:-translate-y-0.5 transition-transform duration-300">
            <div className={`absolute -right-6 -top-6 w-24 h-24 ${k.bg} rounded-full blur-2xl group-hover:scale-150 transition-transform duration-500`} />
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest m-0 relative z-10">{k.label}</p>
            <p className={`text-4xl font-extrabold ${k.color} mt-2 relative z-10 tracking-tight`}>{k.value}</p>
          </div>
        ))}
      </div>

      {/* Upload zone */}
      <div
        className={`relative glass-card border-2 border-dashed mb-6 text-center cursor-pointer transition-all duration-300 flex flex-col items-center justify-center p-8 overflow-hidden
          ${dragOver ? 'border-blue-400 bg-blue-50/80 scale-[1.01]' : 'border-slate-300 hover:border-blue-300 hover:bg-slate-50/50'}`}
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
          className="hidden"
          onChange={e => handleUpload(e.target.files)}
        />
        {uploading ? (
          <div className="flex flex-col items-center gap-3 py-2 animate-in zoom-in-95 duration-300">
            <div className="relative">
              <svg className="animate-spin w-10 h-10 text-blue-200" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                <path className="text-blue-600" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            </div>
            <span className="text-sm font-bold text-blue-700">Procesando con Azure AI…</span>
          </div>
        ) : (
          <div className="py-2">
            <div className="w-14 h-14 rounded-full bg-blue-100 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform duration-300">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
            </div>
            <p className="text-sm font-bold text-slate-700 m-0">Arrastra documentos aquí o haz clic para buscar</p>
            <p className="text-[11px] font-medium text-slate-400 mt-1.5">PDF, JPEG, PNG, WEBP · Facturas, albaranes y devoluciones</p>
          </div>
        )}
      </div>

      {uploadMsg && (
        <div className={`mb-6 px-4 py-3 text-sm font-medium rounded-xl border flex items-center gap-3 animate-in slide-in-from-top-2
          ${uploadMsg.type === 'ok' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-red-50 text-red-800 border-red-200'}`}>
          <div className={`w-2 h-2 rounded-full ${uploadMsg.type === 'ok' ? 'bg-emerald-500' : 'bg-red-500'}`} />
          {uploadMsg.text}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <select 
          className="text-xs font-semibold border border-slate-200 bg-white text-slate-600 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-shadow cursor-pointer shadow-sm"
          value={filterStatus} 
          onChange={e => setFilterStatus(e.target.value)}
        >
          <option value="">Todos los estados</option>
          {(Object.keys(STATUS_LABELS) as DocStatus[]).map(s => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
        </select>
        <select 
          className="text-xs font-semibold border border-slate-200 bg-white text-slate-600 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-shadow cursor-pointer shadow-sm"
          value={filterType} 
          onChange={e => setFilterType(e.target.value)}
        >
          <option value="">Todos los tipos</option>
          {(Object.keys(DOC_TYPE_LABELS) as DocType[]).map(t => (
            <option key={t} value={t}>{DOC_TYPE_LABELS[t]}</option>
          ))}
        </select>
        <button
          onClick={fetchDocs}
          className="text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-100 rounded-lg px-3 py-2 transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
        >
          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Actualizar
        </button>
        <span className="ml-auto text-xs font-semibold text-slate-400">
          {docs.length} documento{docs.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-20 text-center flex flex-col items-center gap-3">
              <svg className="animate-spin w-6 h-6 text-blue-400" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                <path className="text-blue-600" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span className="text-sm font-semibold text-slate-400">Cargando bandeja...</span>
            </div>
          ) : docs.length === 0 ? (
            <div className="py-20 text-center flex flex-col items-center">
              <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mb-3">
                <svg className="w-5 h-5 text-slate-300" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <span className="text-sm font-semibold text-slate-400">Sin documentos. Sube uno para empezar.</span>
            </div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-200">
                  {['Tipo', 'Archivo', 'Proveedor', 'Pedido', 'Estado', 'Confianza', 'Discrepancias', 'Fecha', ''].map(h => (
                    <th key={h} className="px-5 py-3 text-[11px] font-bold text-slate-400 uppercase tracking-widest whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white/30">
                {docs.map((doc) => (
                  <tr
                    key={doc.id}
                    className="group hover:bg-white/80 transition-colors"
                  >
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 text-blue-600 bg-blue-50 w-fit px-2.5 py-1.5 rounded-md">
                        {TYPE_ICONS[doc.docType]}
                        <span className="text-[11px] font-bold tracking-wide">{DOC_TYPE_LABELS[doc.docType]}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 max-w-[220px]">
                      <p className="m-0 font-bold text-slate-800 truncate">{doc.filename}</p>
                      <p className="m-0 mt-0.5 text-[11px] font-medium text-slate-400">{doc.lineCount} línea{doc.lineCount !== 1 ? 's' : ''}</p>
                    </td>
                    <td className="px-5 py-4 font-medium text-slate-600">
                      {doc.supplierName ?? <span className="text-slate-300">—</span>}
                    </td>
                    <td className="px-5 py-4">
                      {doc.poNumber ? (
                        <span className="font-mono text-[11px] bg-indigo-50 text-indigo-700 px-2 py-1 rounded font-bold border border-indigo-100">
                          {doc.poNumber}
                        </span>
                      ) : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap"><StatusBadge status={doc.status} /></td>
                    <td className="px-5 py-4 whitespace-nowrap"><ConfidenceBar value={doc.confidence} /></td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      {doc.discrepancies.length > 0 ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-md border border-rose-100">
                          <span className="w-1.5 h-1.5 bg-rose-500 rounded-full" />
                          {doc.discrepancies.length} alertas
                        </span>
                      ) : (
                        <span className="inline-flex items-center text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-100">
                          <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"/></svg>
                          Perfecto
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-[11px] font-semibold text-slate-400 whitespace-nowrap">
                      {new Date(doc.createdAt).toLocaleDateString('es-ES')}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/review/${doc.id}`}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 bg-white border border-slate-200 shadow-sm px-3 py-1.5 rounded-lg hover:text-blue-600 hover:border-blue-200 hover:bg-blue-50 hover:shadow transition-all"
                      >
                        Revisar
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7"/></svg>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
