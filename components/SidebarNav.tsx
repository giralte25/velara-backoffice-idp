'use client'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import axios from 'axios'
import LogoutButton from '@/app/components/LogoutButton'

interface SessionUser {
  name: string | null
  email: string | null
  role: string | null
}

const NAV_ITEMS = [
  { href: '/', label: 'Bandeja de entrada', icon: InboxIcon },
  { href: '/panel', label: 'Panel analítico', icon: ChartIcon },
  { href: '/proveedores', label: 'Proveedores', icon: SuppliersIcon },
  { href: '/alertas', label: 'Centro de alertas', icon: BellIcon },
]

const ADMIN_ITEMS = [
  { href: '/settings/users', label: 'Roles y Usuarios', icon: UsersIcon },
  { href: '/admin/audit', label: 'Auditoría', icon: AuditIcon },
]

export default function SidebarNav({ user }: { user: SessionUser }) {
  const pathname = usePathname()
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    axios.get<{ unreadCount: number }>('/api/notifications?unread=true')
      .then(r => setUnread(r.data.unreadCount))
      .catch(() => {/* silencioso */})
  }, [pathname])

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href))

  const linkClass = (href: string) =>
    `flex items-center justify-between px-3 py-2.5 rounded-lg font-medium text-sm transition-all group ${
      isActive(href)
        ? 'bg-blue-500/10 text-blue-400'
        : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
    }`

  return (
    <aside className="w-[240px] bg-gradient-to-b from-slate-900 to-slate-950 flex flex-col shrink-0 border-r border-slate-800 shadow-2xl z-10 relative">
      {/* Logo */}
      <div className="p-6 border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-bold text-white shadow-lg shadow-blue-500/20">
            V
          </div>
          <div>
            <p className="text-white font-bold text-sm tracking-tight m-0">Velara Group</p>
            <p className="text-slate-400 text-xs font-medium m-0">AI CoE · IDP</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="p-4 flex-1 flex flex-col gap-2">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={linkClass(href)}>
            <span className="flex items-center gap-3">
              <Icon />
              {label}
            </span>
            {href === '/alertas' && unread > 0 && (
              <span className="bg-blue-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded min-w-[18px] text-center">
                {unread > 99 ? '99+' : unread}
              </span>
            )}
          </Link>
        ))}

        {user.role === 'Admin' && (
          <>
            <p className="text-slate-500 text-[10px] uppercase font-bold tracking-wider px-3 mt-4 mb-1">Administración</p>
            {ADMIN_ITEMS.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} className={linkClass(href)}>
                <span className="flex items-center gap-3">
                  <Icon />
                  {label}
                </span>
              </Link>
            ))}
          </>
        )}
      </nav>

      {/* Status & User */}
      <div className="border-t border-white/5 bg-black/20 flex flex-col">
        <div className="p-5 border-b border-white/5">
          <p className="text-slate-400 text-[10px] uppercase font-bold tracking-wider m-0 mb-2">Azure Doc Intelligence</p>
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </span>
            <p className="text-slate-300 text-xs font-medium m-0">Sistema Operativo</p>
          </div>
        </div>

        <div className="p-4 flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-white text-xs font-bold truncate max-w-[120px]">{user.name}</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                user.role === 'Admin' ? 'bg-indigo-500/20 text-indigo-300'
                : user.role === 'Revisor' ? 'bg-blue-500/20 text-blue-300'
                : 'bg-slate-500/20 text-slate-300'
              }`}>
                {user.role || 'User'}
              </span>
              <span className="text-slate-400 text-[10px] truncate max-w-[80px]">{user.email}</span>
            </div>
          </div>
          <LogoutButton />
        </div>
      </div>
    </aside>
  )
}

function InboxIcon() {
  return (
    <svg className="w-4 h-4 transition-transform group-hover:scale-110" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
    </svg>
  )
}
function ChartIcon() {
  return (
    <svg className="w-4 h-4 transition-transform group-hover:scale-110" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  )
}
function SuppliersIcon() {
  return (
    <svg className="w-4 h-4 transition-transform group-hover:scale-110" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  )
}
function BellIcon() {
  return (
    <svg className="w-4 h-4 transition-transform group-hover:scale-110" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
    </svg>
  )
}
function UsersIcon() {
  return (
    <svg className="w-4 h-4 transition-transform group-hover:scale-110" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
    </svg>
  )
}
function AuditIcon() {
  return (
    <svg className="w-4 h-4 transition-transform group-hover:scale-110" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  )
}
