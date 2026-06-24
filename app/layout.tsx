import type { Metadata } from 'next'
import { getServerSession } from 'next-auth'
import { authOptions } from './api/auth/[...nextauth]/route'
import { Providers } from './providers'
import './globals.css'
import SidebarNav from '@/components/SidebarNav'
import Copilot from '@/components/Copilot'

export const metadata: Metadata = {
  title: 'Velara IDP',
  description: 'Plataforma centralizada de procesamiento de documentos — Velara Group AI CoE',
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions)

  const sessionUser = session?.user
    ? {
        name: session.user.name ?? null,
        email: session.user.email ?? null,
        role: (session.user as { role?: string | null }).role ?? null,
      }
    : null

  return (
    <html lang="es">
      <body className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-blue-200 selection:text-blue-900">
        <Providers>
          {sessionUser ? (
            <div className="flex min-h-screen">
              <SidebarNav user={sessionUser} />
              <main className="flex-1 min-w-0 relative">
                <div className="absolute top-0 left-0 w-full h-64 bg-gradient-to-b from-blue-50/50 to-transparent pointer-events-none z-0" />
                <div className="p-8 lg:p-10 relative z-10 max-w-7xl mx-auto">
                  {children}
                </div>
              </main>
              <Copilot />
            </div>
          ) : (
            <main className="relative z-10 w-full h-full">{children}</main>
          )}
        </Providers>
      </body>
    </html>
  )
}
