'use client'

import { useState } from 'react'

type Role = 'Admin' | 'Revisor' | 'Lector'
type UserStatus = 'Activo' | 'Inactivo'

interface MockUser {
  id: string
  name: string
  email: string
  role: Role
  status: UserStatus
  lastLogin: string
}

const INITIAL_USERS: MockUser[] = [
  { id: '1', name: 'Administrador de Validación', email: 'admin@velara.com', role: 'Admin', status: 'Activo', lastLogin: 'Hace 2 min' },
  { id: '2', name: 'Carlos Logistics', email: 'carlos.log@velara.com', role: 'Revisor', status: 'Activo', lastLogin: 'Hace 5 horas' },
  { id: '3', name: 'Marta Finance', email: 'marta.fin@velara.com', role: 'Lector', status: 'Inactivo', lastLogin: 'Hace 12 días' },
]

export default function UsersManagementPage() {
  const [users, setUsers] = useState<MockUser[]>(INITIAL_USERS)
  const [isAdding, setIsAdding] = useState(false)

  // Mock form state
  const [newName, setNewName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newRole, setNewRole] = useState<Role>('Revisor')

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName || !newEmail) return
    const newUser: MockUser = {
      id: Math.random().toString(),
      name: newName,
      email: newEmail,
      role: newRole,
      status: 'Activo',
      lastLogin: 'Nunca',
    }
    setUsers([...users, newUser])
    setNewName('')
    setNewEmail('')
    setIsAdding(false)
  }

  const handleDelete = (id: string) => {
    setUsers(users.filter(u => u.id !== id))
  }

  const toggleStatus = (id: string) => {
    setUsers(users.map(u => u.id === id ? { ...u, status: u.status === 'Activo' ? 'Inactivo' : 'Activo' } : u))
  }

  return (
    <div className="animate-in fade-in duration-500">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 m-0">Gestión de Usuarios</h1>
          <p className="text-sm font-medium text-slate-500 mt-1">
            Administra accesos y roles de la plataforma IDP
          </p>
        </div>
        <button 
          onClick={() => setIsAdding(true)}
          className="flex items-center gap-2 bg-slate-900 hover:bg-black text-white px-4 py-2.5 rounded-lg text-sm font-bold shadow-md transition-all active:scale-95"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4"/></svg>
          Nuevo Usuario
        </button>
      </div>

      {/* Info Notice about DB Migration */}
      <div className="mb-6 bg-blue-50/50 border border-blue-200 rounded-xl p-4 flex gap-4">
        <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
          <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
        </div>
        <div>
          <h3 className="text-sm font-bold text-blue-900 m-0">Aviso de Migración en curso</h3>
          <p className="text-xs font-medium text-blue-700/80 mt-1 m-0">
            Esta interfaz está operando temporalmente con datos en memoria. La persistencia completa de roles y usuarios estará disponible en cuanto el equipo de base de datos finalice la migración a PostgreSQL.
          </p>
        </div>
      </div>

      {isAdding && (
        <div className="glass-card p-6 mb-6 animate-in slide-in-from-top-4 border-blue-200">
          <h3 className="text-sm font-bold text-slate-900 mb-4">Añadir Nuevo Usuario</h3>
          <form onSubmit={handleAddUser} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Nombre completo</label>
              <input type="text" value={newName} onChange={e => setNewName(e.target.value)} placeholder="Ej: Ana Torres" className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none" required />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Email corporativo</label>
              <input type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} placeholder="ana@velara.com" className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none" required />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Rol</label>
              <select value={newRole} onChange={e => setNewRole(e.target.value as Role)} className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none">
                <option value="Admin">Admin (Control Total)</option>
                <option value="Revisor">Revisor (Aprobar/Rechazar)</option>
                <option value="Lector">Lector (Solo Lectura)</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setIsAdding(false)} className="px-4 py-2 rounded-lg text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors">Cancelar</button>
              <button type="submit" className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-colors">Guardar</button>
            </div>
          </form>
        </div>
      )}

      <div className="glass-card overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="bg-slate-50/50 border-b border-slate-200">
              <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest">Usuario</th>
              <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest">Rol</th>
              <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest">Estado</th>
              <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest">Último Acceso</th>
              <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white/30">
            {users.map(user => (
              <tr key={user.id} className="group hover:bg-white/80 transition-colors">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-slate-200 to-slate-300 flex items-center justify-center text-xs font-bold text-slate-600">
                      {user.name.charAt(0)}
                    </div>
                    <div>
                      <p className="m-0 font-bold text-slate-800">{user.name}</p>
                      <p className="m-0 text-[11px] font-medium text-slate-400">{user.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className={`inline-flex items-center px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border
                    ${user.role === 'Admin' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 
                      user.role === 'Revisor' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                    {user.role}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <button 
                    onClick={() => toggleStatus(user.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors
                    ${user.status === 'Activo' ? 'bg-emerald-50 text-emerald-700 hover:bg-rose-50 hover:text-rose-700' : 'bg-rose-50 text-rose-700 hover:bg-emerald-50 hover:text-emerald-700'}`}
                    title="Clic para cambiar estado"
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${user.status === 'Activo' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                    {user.status}
                  </button>
                </td>
                <td className="px-6 py-4 text-xs font-medium text-slate-500">
                  {user.lastLogin}
                </td>
                <td className="px-6 py-4 text-right">
                  <button 
                    onClick={() => handleDelete(user.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                    title="Eliminar usuario"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  </button>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan={5} className="py-10 text-center text-slate-500 text-sm font-medium">No hay usuarios registrados.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
