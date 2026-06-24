import prisma from '@/lib/prisma'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { redirect } from 'next/navigation'

export default async function AuditPage() {
  const session = await getServerSession(authOptions)
  if (session?.user?.role !== 'Admin') {
    redirect('/')
  }

  const auditLogs = await prisma.auditLog.findMany({
    include: { document: true },
    orderBy: { createdAt: 'desc' }
  })

  return (
    <div className="animate-in fade-in duration-500">
      <div className="mb-8">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 m-0">Registro de Auditoría</h1>
        <p className="text-sm font-medium text-slate-500 mt-1">
          Historial global de acciones y eventos del sistema (Datos en Tiempo Real)
        </p>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex gap-2">
            <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-slate-900 text-white cursor-pointer shadow-sm">Todos</span>
            <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-white text-slate-500 border border-slate-200 cursor-pointer hover:bg-slate-50">Ingestas IA</span>
            <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-white text-slate-500 border border-slate-200 cursor-pointer hover:bg-slate-50">Acciones Humanas</span>
          </div>
        </div>
        
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="bg-white/30 border-b border-slate-200">
              <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest w-[160px]">Fecha</th>
              <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest w-[160px]">Actor</th>
              <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest w-[180px]">Acción</th>
              <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest">Documento</th>
              <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase tracking-widest">Detalles</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white/30">
            {auditLogs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-sm font-medium text-slate-400">
                  No hay registros de auditoría todavía. Sube un documento para empezar.
                </td>
              </tr>
            ) : (
              auditLogs.map(log => {
                let parsedDetails: any = {}
                try {
                  parsedDetails = log.details ? JSON.parse(log.details) : {}
                } catch (e) {}

                const dateStr = new Date(log.createdAt).toLocaleString('es-ES', {
                  day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
                })

                return (
                  <tr key={log.id} className="hover:bg-white/80 transition-colors group">
                    <td className="px-6 py-4 text-xs font-medium text-slate-400 whitespace-nowrap">
                      {dateStr}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-bold
                        ${log.actor === 'system' ? 'bg-purple-50 text-purple-700 border border-purple-200' : 'bg-blue-50 text-blue-700 border border-blue-200'}`}>
                        {log.actor === 'system' ? (
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
                        ) : (
                          <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                        )}
                        {log.actor === 'system' ? 'Sistema / IA' : log.actor}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-bold text-slate-800 text-xs">
                      {log.action}
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-600 font-medium">
                      {log.document ? log.document.filename : parsedDetails.filename || '—'}
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500">
                      {log.action === 'INGESTED' ? (
                        <span>
                          Clasificación y Extracción vía <strong className="text-purple-600">{parsedDetails.llmModel || 'gpt-4o'}</strong>.
                          {parsedDetails.status && ` Estado: ${parsedDetails.status}.`}
                        </span>
                      ) : (
                        <span>
                          {Object.keys(parsedDetails).length > 0 ? JSON.stringify(parsedDetails) : '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
