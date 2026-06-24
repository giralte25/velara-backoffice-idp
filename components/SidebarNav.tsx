'use client'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import axios from 'axios'

const NAV_ITEMS = [
  { href: '/', label: 'Bandeja de entrada', icon: <InboxIcon /> },
  { href: '/panel', label: 'Panel analítico', icon: <ChartIcon /> },
  { href: '/proveedores', label: 'Proveedores', icon: <SuppliersIcon /> },
  { href: '/alertas', label: 'Centro de alertas', icon: <BellIcon /> },
]

export default function SidebarNav() {
  const pathname = usePathname()
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    axios.get<{ unreadCount: number }>('/api/notifications?unread=true')
      .then(r => setUnread(r.data.unreadCount))
      .catch(() => {/* silencioso */})
  }, [pathname])

  return (
    <aside style={{
      width: 220, background: '#0f2850',
      display: 'flex', flexDirection: 'column', flexShrink: 0,
    }}>
      {/* Logo */}
      <div style={{ padding: '28px 24px 24px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 30, height: 30, background: '#1d4ed8',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 700, color: '#fff', fontSize: 14,
          }}>V</div>
          <div>
            <p style={{ color: '#fff', fontWeight: 600, fontSize: 13, margin: 0 }}>Velara Group</p>
            <p style={{ color: '#475569', fontSize: 11, margin: 0 }}>AI CoE · IDP</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav style={{ padding: '16px 12px', flex: 1 }}>
        {NAV_ITEMS.map(item => {
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
          const isAlerts = item.href === '/alertas'
          return (
            <a key={item.href} href={item.href} style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '9px 12px', marginBottom: 2,
              background: active ? 'rgba(59,130,246,0.12)' : 'transparent',
              color: active ? '#93c5fd' : '#64748b',
              textDecoration: 'none', fontSize: 13, fontWeight: active ? 500 : 400,
              justifyContent: 'space-between',
            }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {item.icon}
                {item.label}
              </span>
              {isAlerts && unread > 0 && (
                <span style={{
                  background: '#1d4ed8', color: '#fff', fontSize: 10,
                  padding: '1px 6px', fontWeight: 700, minWidth: 18, textAlign: 'center',
                }}>
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
            </a>
          )
        })}
      </nav>

      {/* Status */}
      <div style={{ padding: '16px 24px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
        <p style={{ color: '#334155', fontSize: 11, margin: 0 }}>Azure Document Intelligence</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 4 }}>
          <div style={{ width: 6, height: 6, background: '#3b82f6' }} />
          <p style={{ color: '#475569', fontSize: 11, margin: 0 }}>Conectado</p>
        </div>
      </div>
    </aside>
  )
}

function InboxIcon() {
  return (
    <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
    </svg>
  )
}

function ChartIcon() {
  return (
    <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  )
}

function SuppliersIcon() {
  return (
    <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  )
}

function BellIcon() {
  return (
    <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
    </svg>
  )
}
