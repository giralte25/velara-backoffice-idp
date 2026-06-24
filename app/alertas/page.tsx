'use client'
import { useEffect, useState } from 'react'
import axios from 'axios'

interface Notification {
  id: string
  type: string
  severity: string
  title: string
  message: string
  read: boolean
  documentId: string | null
  documentFilename: string | null
  documentType: string | null
  createdAt: string
}

const SEVERITY_STYLES: Record<string, { bg: string; border: string; dot: string; label: string }> = {
  error:   { bg: '#fff1f2', border: '#fecaca', dot: '#ef4444', label: 'Error' },
  warning: { bg: '#fffbeb', border: '#fde68a', dot: '#f59e0b', label: 'Advertencia' },
  info:    { bg: '#eff6ff', border: '#bfdbfe', dot: '#3b82f6', label: 'Info' },
}

const TYPE_ICONS: Record<string, string> = {
  DUPLICATE:     '⚠',
  ANOMALY:       '⛔',
  REVIEW_NEEDED: '👁',
  PAYMENT_DUE:   '📅',
  EXPORT_READY:  '✓',
}

export default function AlertasPage() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'unread' | 'error' | 'warning'>('all')

  async function fetchNotifications() {
    const r = await axios.get<{ notifications: Notification[]; unreadCount: number }>('/api/notifications')
    setNotifications(r.data.notifications)
    setUnreadCount(r.data.unreadCount)
  }

  useEffect(() => {
    fetchNotifications().finally(() => setLoading(false))
  }, [])

  async function markAllRead() {
    await axios.patch('/api/notifications', { markAll: true })
    await fetchNotifications()
  }

  async function markRead(id: string) {
    await axios.patch('/api/notifications', { ids: [id] })
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
    setUnreadCount(prev => Math.max(0, prev - 1))
  }

  const filtered = notifications.filter(n => {
    if (filter === 'unread') return !n.read
    if (filter === 'error') return n.severity === 'error'
    if (filter === 'warning') return n.severity === 'warning'
    return true
  })

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <h1 style={{ color: '#0f172a', fontSize: 22, fontWeight: 700, margin: 0 }}>
            Centro de alertas
            {unreadCount > 0 && (
              <span style={{ background: '#1d4ed8', color: '#fff', fontSize: 12, padding: '2px 8px', marginLeft: 10, fontWeight: 600 }}>
                {unreadCount} nuevas
              </span>
            )}
          </h1>
          <p style={{ color: '#64748b', fontSize: 13, margin: '4px 0 0' }}>
            Alertas de duplicados, anomalías, revisiones pendientes y vencimientos
          </p>
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllRead} style={{
            background: '#fff', border: '1px solid #e2e8f0',
            color: '#475569', padding: '8px 16px', fontSize: 12, cursor: 'pointer',
          }}>
            Marcar todo como leído
          </button>
        )}
      </div>

      {/* Filtros */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {([['all', 'Todas'], ['unread', `No leídas (${unreadCount})`], ['error', 'Errores'], ['warning', 'Advertencias']] as const).map(([key, label]) => (
          <button key={key} onClick={() => setFilter(key)} style={{
            padding: '6px 14px', fontSize: 12,
            background: filter === key ? '#1d4ed8' : '#fff',
            color: filter === key ? '#fff' : '#475569',
            border: '1px solid', borderColor: filter === key ? '#1d4ed8' : '#e2e8f0',
            cursor: 'pointer',
          }}>{label}</button>
        ))}
      </div>

      {loading ? (
        <p style={{ color: '#94a3b8', fontSize: 14 }}>Cargando alertas…</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filtered.map(n => {
            const s = SEVERITY_STYLES[n.severity] ?? SEVERITY_STYLES.info
            return (
              <div key={n.id} style={{
                background: n.read ? '#fff' : s.bg,
                border: `1px solid ${n.read ? '#e2e8f0' : s.border}`,
                padding: '14px 18px',
                display: 'flex', gap: 14, alignItems: 'flex-start',
              }}>
                <div style={{ marginTop: 2, fontSize: 16, lineHeight: 1 }}>{TYPE_ICONS[n.type] ?? '·'}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <p style={{ margin: 0, fontWeight: n.read ? 400 : 600, fontSize: 14, color: '#0f172a' }}>
                      {n.title}
                    </p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                      <span style={{
                        background: n.read ? '#f1f5f9' : s.bg,
                        color: n.read ? '#64748b' : (n.severity === 'error' ? '#dc2626' : n.severity === 'warning' ? '#92400e' : '#1d4ed8'),
                        fontSize: 11, padding: '2px 8px', border: `1px solid ${n.read ? '#e2e8f0' : s.border}`,
                      }}>
                        {s.label}
                      </span>
                      <span style={{ color: '#94a3b8', fontSize: 11 }}>
                        {new Date(n.createdAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: '#475569', lineHeight: 1.5 }}>{n.message}</p>
                  <div style={{ display: 'flex', gap: 12, marginTop: 8, alignItems: 'center' }}>
                    {n.documentFilename && (
                      <a href={n.documentId ? `/review/${n.documentId}` : '#'} style={{ color: '#1d4ed8', fontSize: 12, textDecoration: 'none', fontWeight: 500 }}>
                        Ver documento →
                      </a>
                    )}
                    {!n.read && (
                      <button onClick={() => markRead(n.id)} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: 12, cursor: 'pointer', padding: 0 }}>
                        Marcar como leído
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
          {filtered.length === 0 && (
            <div style={{ textAlign: 'center', padding: '48px 0', color: '#94a3b8' }}>
              <p style={{ fontSize: 14 }}>Sin alertas{filter !== 'all' ? ' con este filtro' : ''}.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
