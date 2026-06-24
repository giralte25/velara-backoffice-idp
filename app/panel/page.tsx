'use client'
import { useEffect, useState } from 'react'
import axios from 'axios'
import type { PlatformKpis } from '@/lib/analytics'

const KPI_CARD = ({ label, value, sub, accent }: { label: string; value: string | number; sub?: string; accent?: boolean }) => (
  <div style={{
    background: '#fff', border: '1px solid #e2e8f0',
    padding: '22px 24px', flex: 1, minWidth: 160,
  }}>
    <p style={{ color: '#94a3b8', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', margin: 0 }}>{label}</p>
    <p style={{ color: accent ? '#1d4ed8' : '#0f172a', fontSize: 32, fontWeight: 700, margin: '6px 0 0', lineHeight: 1 }}>{value}</p>
    {sub && <p style={{ color: '#64748b', fontSize: 12, margin: '6px 0 0' }}>{sub}</p>}
  </div>
)

function BarChart({ data }: { data: Array<{ month: string; count: number; autoApproved: number }> }) {
  if (!data.length) return <p style={{ color: '#94a3b8', fontSize: 13 }}>Sin datos suficientes</p>
  const max = Math.max(...data.map(d => d.count), 1)
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 120, padding: '0 0 4px' }}>
      {data.map(d => (
        <div key={d.month} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, gap: 4 }}>
          <div style={{ display: 'flex', flexDirection: 'column-reverse', height: 100, width: '100%', gap: 2 }}>
            <div style={{ background: '#bfdbfe', height: `${(d.count / max) * 100}%`, minHeight: 2, width: '100%' }} title={`Total: ${d.count}`} />
            <div style={{ background: '#1d4ed8', height: `${(d.autoApproved / max) * 100}%`, minHeight: 0, width: '100%' }} title={`Auto-aprobados: ${d.autoApproved}`} />
          </div>
          <span style={{ fontSize: 10, color: '#94a3b8' }}>{d.month.slice(5)}</span>
        </div>
      ))}
    </div>
  )
}

function DonutSlice({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? (value / max) * 100 : 0
  const r = 40, cx = 50, cy = 50
  const circ = 2 * Math.PI * r
  const dash = (pct / 100) * circ
  return (
    <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={14}
      strokeDasharray={`${dash} ${circ - dash}`}
      strokeDashoffset={circ / 4}
      style={{ transition: 'stroke-dasharray 0.5s' }}
    />
  )
}

export default function PanelPage() {
  const [kpis, setKpis] = useState<PlatformKpis | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    axios.get<PlatformKpis>('/api/kpis')
      .then(r => setKpis(r.data))
      .catch(e => setError(String(e)))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <p style={{ color: '#94a3b8', fontSize: 14 }}>Cargando métricas…</p>
  if (error) return <p style={{ color: '#ef4444', fontSize: 14 }}>{error}</p>
  if (!kpis) return null

  const statusMax = kpis.total || 1

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ color: '#0f172a', fontSize: 22, fontWeight: 700, margin: 0 }}>Panel analítico</h1>
        <p style={{ color: '#64748b', fontSize: 13, margin: '4px 0 0' }}>Visibilidad en tiempo real del procesamiento de documentos</p>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
        <KPI_CARD label="Total documentos" value={kpis.total} />
        <KPI_CARD label="Auto-aprobación" value={`${kpis.autoApprovalRate}%`} sub={`${kpis.autoApproved} documentos`} accent />
        <KPI_CARD label="Backlog revisión" value={kpis.backlog} sub={kpis.backlog > 0 ? 'Requieren atención' : 'Sin pendientes'} />
        <KPI_CARD label="Horas ahorradas" value={`${kpis.estimatedHoursSaved}h`} sub="Estimado vs proceso manual" accent />
        <KPI_CARD label="Importe procesado" value={`${(kpis.totalAmountProcessed / 1000).toFixed(1)}K€`} />
        <KPI_CARD label="Confianza media IA" value={`${kpis.avgConfidence}%`} accent />
      </div>

      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        {/* Gráfico de barras mensual */}
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', padding: '20px 22px', flex: 2, minWidth: 260 }}>
          <p style={{ color: '#0f2850', fontWeight: 600, fontSize: 14, margin: '0 0 4px' }}>Evolución mensual</p>
          <p style={{ color: '#94a3b8', fontSize: 11, margin: '0 0 16px' }}>
            <span style={{ display: 'inline-block', width: 10, height: 10, background: '#1d4ed8', marginRight: 4 }} />Auto-aprobados
            <span style={{ display: 'inline-block', width: 10, height: 10, background: '#bfdbfe', marginRight: 4, marginLeft: 12 }} />Total
          </p>
          <BarChart data={kpis.byMonth} />
        </div>

        {/* Distribución por tipo */}
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', padding: '20px 22px', flex: 1, minWidth: 180 }}>
          <p style={{ color: '#0f2850', fontWeight: 600, fontSize: 14, margin: '0 0 16px' }}>Por tipo de documento</p>
          <svg viewBox="0 0 100 100" style={{ width: 100, height: 100, margin: '0 auto', display: 'block', transform: 'rotate(-90deg)' }}>
            <circle cx="50" cy="50" r="40" fill="none" stroke="#f1f5f9" strokeWidth="14" />
            <DonutSlice value={kpis.byDocType.INVOICE} max={statusMax} color="#1d4ed8" />
          </svg>
          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {([['INVOICE', 'Facturas', '#1d4ed8'], ['DELIVERY_NOTE', 'Albaranes', '#3b82f6'], ['RETURN', 'Devoluciones', '#93c5fd']] as const).map(([key, label, color]) => (
              <div key={key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#475569' }}>
                  <span style={{ width: 8, height: 8, background: color, display: 'inline-block' }} />{label}
                </span>
                <strong style={{ color: '#0f172a' }}>{kpis.byDocType[key]}</strong>
              </div>
            ))}
          </div>
        </div>

        {/* Anomalías y duplicados */}
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', padding: '20px 22px', flex: 1, minWidth: 180 }}>
          <p style={{ color: '#0f2850', fontWeight: 600, fontSize: 14, margin: '0 0 16px' }}>Control de calidad</p>
          {[
            { label: 'Auto-aprobados', val: kpis.autoApproved, color: '#1d4ed8' },
            { label: 'En revisión', val: kpis.needsReview, color: '#6366f1' },
            { label: 'Aprobados manual', val: kpis.approved, color: '#2563eb' },
            { label: 'Rechazados', val: kpis.rejected, color: '#64748b' },
            { label: 'Exportados SAP', val: kpis.exported, color: '#0f2850' },
            { label: 'Duplicados detect.', val: kpis.withDuplicates, color: '#ef4444' },
            { label: 'Con anomalías', val: kpis.withAnomalies, color: '#f59e0b' },
          ].map(({ label, val, color }) => (
            <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, marginBottom: 8 }}>
              <span style={{ color: '#475569', display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 8, height: 8, background: color, display: 'inline-block' }} />{label}
              </span>
              <strong style={{ color: '#0f172a' }}>{val}</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
