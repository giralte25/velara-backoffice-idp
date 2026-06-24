import type { Metadata } from 'next'
import './globals.css'
import SidebarNav from '@/components/SidebarNav'
import Copilot from '@/components/Copilot'

export const metadata: Metadata = {
  title: 'Velara IDP',
  description: 'Plataforma centralizada de procesamiento de documentos — Velara Group AI CoE',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen" style={{ background: '#f0f4f8' }}>
        <div className="flex min-h-screen">
          <SidebarNav />
          <main style={{ flex: 1, minWidth: 0, padding: '32px 36px' }}>
            {children}
          </main>
        </div>
        <Copilot />
      </body>
    </html>
  )
}
