import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Velara IDP',
  description: 'Procesamiento inteligente de documentos — Velara Group AI CoE',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen" style={{ background: '#f0f4f8' }}>
        <div className="flex min-h-screen">

          {/* Sidebar */}
          <aside style={{
            width: 220,
            background: '#0f2850',
            display: 'flex',
            flexDirection: 'column',
            flexShrink: 0,
          }}>
            {/* Logo */}
            <div style={{ padding: '28px 24px 24px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{
                  width: 30, height: 30,
                  background: '#1d4ed8',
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
              <a href="/" style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '9px 12px',
                background: 'rgba(59,130,246,0.12)',
                color: '#93c5fd', textDecoration: 'none', fontSize: 13, fontWeight: 500,
              }}>
                <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                Bandeja de entrada
              </a>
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

          {/* Main */}
          <main style={{ flex: 1, minWidth: 0, padding: '32px 36px' }}>
            {children}
          </main>
        </div>
      </body>
    </html>
  )
}
