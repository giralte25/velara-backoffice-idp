'use client'
import { useEffect, useState } from 'react'
import axios from 'axios'

interface SupplierScore {
  id: string
  name: string
  taxId: string
  iban: string | null
  email: string | null
  totalDocuments: number
  documentsWithDiscrepancies: number
  discrepancyRate: number
  autoApprovalRate: number
  returns: number
  rejected: number
  totalAmountProcessed: number
  reliabilityScore: number | null
}

function ScoreBar({ score }: { score: number | null }) {
  if (score === null) return <span style={{ color: '#94a3b8', fontSize: 12 }}>Sin datos</span>
  const color = score >= 80 ? '#1d4ed8' : score >= 60 ? '#6366f1' : '#64748b'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ flex: 1, height: 6, background: '#e2e8f0', maxWidth: 100 }}>
        <div style={{ width: `${score}%`, height: '100%', background: color }} />
      </div>
      <span style={{ fontSize: 13, fontWeight: 600, color, minWidth: 28 }}>{score}</span>
    </div>
  )
}

export default function ProveedoresPage() {
  const [suppliers, setSuppliers] = useState<SupplierScore[]>([])
  const [loading, setLoading] = useState(true)
  const [sort, setSort] = useState<'score' | 'discrepancy' | 'amount'>('score')

  useEffect(() => {
    axios.get<SupplierScore[]>('/api/suppliers')
      .then(r => setSuppliers(r.data))
      .finally(() => setLoading(false))
  }, [])

  const sorted = [...suppliers].sort((a, b) => {
    if (sort === 'score') return (b.reliabilityScore ?? -1) - (a.reliabilityScore ?? -1)
    if (sort === 'discrepancy') return b.discrepancyRate - a.discrepancyRate
    return b.totalAmountProcessed - a.totalAmountProcessed
  })

  const headerStyle: React.CSSProperties = {
    padding: '10px 14px', fontSize: 11, textTransform: 'uppercase',
    letterSpacing: '0.06em', color: '#64748b', background: '#f8fafc',
    borderBottom: '1px solid #e2e8f0', textAlign: 'left', whiteSpace: 'nowrap',
    cursor: 'pointer', userSelect: 'none',
  }
  const cellStyle: React.CSSProperties = { padding: '12px 14px', fontSize: 13, borderBottom: '1px solid #f1f5f9' }

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ color: '#0f172a', fontSize: 22, fontWeight: 700, margin: 0 }}>Scorecard de proveedores</h1>
        <p style={{ color: '#64748b', fontSize: 13, margin: '4px 0 0' }}>
          Ranking de fiabilidad basado en discrepancias, devoluciones y tasas de auto-aprobación
        </p>
      </div>

      {/* Ordenar */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {([['score', 'Por fiabilidad'], ['discrepancy', 'Por discrepancias'], ['amount', 'Por importe']] as const).map(([key, label]) => (
          <button key={key} onClick={() => setSort(key)} style={{
            padding: '6px 14px', fontSize: 12,
            background: sort === key ? '#1d4ed8' : '#fff',
            color: sort === key ? '#fff' : '#475569',
            border: '1px solid', borderColor: sort === key ? '#1d4ed8' : '#e2e8f0',
            cursor: 'pointer',
          }}>{label}</button>
        ))}
      </div>

      {loading ? (
        <p style={{ color: '#94a3b8', fontSize: 14 }}>Cargando proveedores…</p>
      ) : (
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={headerStyle}>Proveedor</th>
                <th style={headerStyle}>NIF</th>
                <th style={{ ...headerStyle, textAlign: 'center' }}>Docs</th>
                <th style={{ ...headerStyle, textAlign: 'center' }}>Discrepancias</th>
                <th style={{ ...headerStyle, textAlign: 'center' }}>Auto-aprob.</th>
                <th style={{ ...headerStyle, textAlign: 'center' }}>Devoluciones</th>
                <th style={{ ...headerStyle, textAlign: 'right' }}>Importe procesado</th>
                <th style={{ ...headerStyle, textAlign: 'center' }}>Fiabilidad</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((s, idx) => (
                <tr key={s.id} style={{ background: idx % 2 === 0 ? '#fff' : '#f8fafc' }}>
                  <td style={cellStyle}>
                    <p style={{ margin: 0, fontWeight: 600, color: '#0f172a' }}>{s.name}</p>
                    {s.email && <p style={{ margin: 0, fontSize: 11, color: '#94a3b8' }}>{s.email}</p>}
                  </td>
                  <td style={{ ...cellStyle, color: '#64748b', fontSize: 12, fontFamily: 'monospace' }}>{s.taxId}</td>
                  <td style={{ ...cellStyle, textAlign: 'center', color: '#0f172a', fontWeight: 600 }}>{s.totalDocuments}</td>
                  <td style={{ ...cellStyle, textAlign: 'center' }}>
                    <span style={{
                      background: s.discrepancyRate >= 30 ? '#e0e7ff' : '#f1f5f9',
                      color: s.discrepancyRate >= 30 ? '#3730a3' : '#475569',
                      padding: '2px 8px', fontSize: 12,
                    }}>
                      {s.discrepancyRate}%
                    </span>
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'center' }}>
                    <span style={{ background: '#dbeafe', color: '#1d4ed8', padding: '2px 8px', fontSize: 12 }}>
                      {s.autoApprovalRate}%
                    </span>
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'center', color: s.returns > 0 ? '#334155' : '#94a3b8', fontSize: 12 }}>
                    {s.returns}
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'right', fontWeight: 600, color: '#0f172a', fontSize: 13 }}>
                    {s.totalAmountProcessed.toLocaleString('es-ES', { minimumFractionDigits: 2 })} €
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'center', minWidth: 140 }}>
                    <ScoreBar score={s.reliabilityScore} />
                  </td>
                </tr>
              ))}
              {sorted.length === 0 && (
                <tr><td colSpan={8} style={{ padding: 32, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>Sin proveedores</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
