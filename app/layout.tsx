import type { Metadata } from 'next'
import { getServerSession } from 'next-auth'
import { authOptions } from './api/auth/[...nextauth]/route'
import Link from 'next/link'
import Sidebar from './components/Sidebar'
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

            <Sidebar session={session} />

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
