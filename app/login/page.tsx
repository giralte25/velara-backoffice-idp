'use client'

import { signIn } from 'next-auth/react'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

const MOCK_USERS = [
  {
    id: 'admin',
    name: 'Administrador de Validación',
    email: 'admin@velara.com',
    role: 'Admin',
    description: 'Control total. Acceso a gestión de usuarios y auditoría.',
    color: 'indigo'
  },
  {
    id: 'revisor',
    name: 'Carlos Revisor',
    email: 'revisor@velara.com',
    role: 'Revisor',
    description: 'Puede ver y procesar (aprobar/rechazar) las facturas.',
    color: 'blue'
  },
  {
    id: 'lector',
    name: 'Marta Lectora',
    email: 'lector@velara.com',
    role: 'Lector',
    description: 'Solo lectura. No puede realizar acciones en documentos.',
    color: 'slate'
  }
]

export default function LoginPage() {
  const router = useRouter()
  const [error, setError] = useState('')
  const [loadingId, setLoadingId] = useState<string | null>(null)

  const handleSelectUser = async (email: string, id: string) => {
    setLoadingId(id)
    setError('')
    
    const res = await signIn('credentials', {
      username: email,
      password: 'admin123',
      redirect: false,
    })

    if (res?.error) {
      setError('Error al iniciar sesión. Inténtalo de nuevo.')
      setLoadingId(null)
    } else {
      router.push('/')
      router.refresh()
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background blobs */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-500/20 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-500/20 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-4xl relative z-10 flex flex-col items-center">
        <div className="flex flex-col items-center mb-10 animate-in slide-in-from-top-4 duration-500">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-bold text-white shadow-xl shadow-blue-500/30 text-3xl mb-4">
            V
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 m-0">Velara Group</h1>
          <p className="text-sm font-semibold text-slate-500 mt-2">Selecciona un perfil de prueba para acceder</p>
        </div>

        {error && (
          <div className="mb-6 bg-rose-50 text-rose-700 p-3 rounded-lg text-xs font-bold border border-rose-200 flex items-center gap-2 animate-in fade-in zoom-in-95">
            <span className="w-2 h-2 bg-rose-500 rounded-full flex-shrink-0" />
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
          {MOCK_USERS.map((user, idx) => (
            <div 
              key={user.id}
              onClick={() => handleSelectUser(user.email, user.id)}
              className="glass-card p-6 flex flex-col items-start gap-4 cursor-pointer hover:scale-105 hover:shadow-2xl transition-all duration-300 animate-in fade-in slide-in-from-bottom-4 group relative overflow-hidden"
              style={{ animationDelay: `${idx * 100}ms` }}
            >
              {loadingId === user.id && (
                <div className="absolute inset-0 bg-white/60 backdrop-blur-sm z-10 flex items-center justify-center">
                  <svg className="animate-spin w-8 h-8 text-blue-600" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                    <path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                </div>
              )}

              <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-lg font-bold text-white shadow-lg
                ${user.color === 'indigo' ? 'bg-gradient-to-br from-indigo-500 to-purple-600 shadow-indigo-500/30' : 
                  user.color === 'blue' ? 'bg-gradient-to-br from-blue-400 to-blue-600 shadow-blue-500/30' : 
                  'bg-gradient-to-br from-slate-400 to-slate-600 shadow-slate-500/30'}`}>
                {user.name.charAt(0)}
              </div>
              
              <div>
                <h3 className="text-lg font-bold text-slate-900 m-0 group-hover:text-blue-600 transition-colors">{user.name}</h3>
                <p className="text-xs font-semibold text-slate-400 m-0">{user.email}</p>
              </div>

              <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider
                ${user.color === 'indigo' ? 'bg-indigo-50 text-indigo-700' : 
                  user.color === 'blue' ? 'bg-blue-50 text-blue-700' : 
                  'bg-slate-100 text-slate-700'}`}>
                {user.role}
              </span>

              <p className="text-sm text-slate-500 m-0 mt-2 leading-relaxed">
                {user.description}
              </p>
            </div>
          ))}
        </div>
        
        <p className="text-xs font-medium text-slate-400 mt-12 bg-white/50 px-4 py-2 rounded-full border border-slate-200">
          Entorno de Pruebas — Migración de base de datos en progreso
        </p>
      </div>
    </div>
  )
}
