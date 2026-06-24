import type { Metadata } from 'next'
import { getServerSession } from 'next-auth'
import { authOptions } from './api/auth/[...nextauth]/route'
import Link from 'next/link'
import LogoutButton from './components/LogoutButton'
import { Providers } from './providers'
import './globals.css'

export const metadata: Metadata = {
  title: 'Velara IDP',
  description: 'Procesamiento inteligente de documentos — Velara Group AI CoE',
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions)

  return (
    <html lang="es">
      <body className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-blue-200 selection:text-blue-900">
        <Providers>
          <div className="flex min-h-screen">

            {/* Sidebar (Solo se muestra si hay sesión) */}
            {session ? (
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
                  <Link href="/" className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-blue-500/10 text-blue-400 font-medium text-sm transition-all hover:bg-blue-500/20 group">
                    <svg className="w-4 h-4 transition-transform group-hover:scale-110" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                    Bandeja de entrada
                  </Link>
                  
                  {session.user?.role === 'Admin' && (
                    <>
                      <Link href="/settings/users" className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-400 font-medium text-sm transition-all hover:bg-white/5 hover:text-slate-200 group">
                        <svg className="w-4 h-4 transition-transform group-hover:scale-110" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                        </svg>
                        Roles y Usuarios
                      </Link>
                      
                      <Link href="/admin/audit" className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-400 font-medium text-sm transition-all hover:bg-white/5 hover:text-slate-200 group">
                        <svg className="w-4 h-4 transition-transform group-hover:scale-110" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        Auditoría
                      </Link>
                    </>
                  )}
                </nav>

                {/* Status & User */}
                <div className="border-t border-white/5 bg-black/20 flex flex-col">
                  <div className="p-5 border-b border-white/5">
                    <p className="text-slate-400 text-[10px] uppercase font-bold tracking-wider m-0 mb-2">Azure Doc Intelligence</p>
                    <div className="flex items-center gap-2">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                      </span>
                      <p className="text-slate-300 text-xs font-medium m-0">Sistema Operativo</p>
                    </div>
                  </div>
                  
                  <div className="p-4 flex items-center justify-between">
                    <div className="flex flex-col">
                      <span className="text-white text-xs font-bold truncate max-w-[120px]">{session.user?.name}</span>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider
                          ${session.user?.role === 'Admin' ? 'bg-indigo-500/20 text-indigo-300' : 
                            session.user?.role === 'Revisor' ? 'bg-blue-500/20 text-blue-300' : 'bg-slate-500/20 text-slate-300'}`}>
                          {session.user?.role || 'User'}
                        </span>
                        <span className="text-slate-400 text-[10px] truncate max-w-[80px]">{session.user?.email}</span>
                      </div>
                    </div>
                    <LogoutButton />
                  </div>
                </div>
              </aside>
            ) : null}

            {/* Main */}
            <main className="flex-1 min-w-0 relative">
              <div className="absolute top-0 left-0 w-full h-64 bg-gradient-to-b from-blue-50/50 to-transparent pointer-events-none z-0"></div>
              <div className={session ? "p-8 lg:p-10 relative z-10 max-w-7xl mx-auto" : "relative z-10 w-full h-full"}>
                {children}
              </div>
            </main>
          </div>
        </Providers>
      </body>
    </html>
  )
}
