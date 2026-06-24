import type { PrismaClient as PrismaClientType } from '@prisma/client'

const globalForPrisma = globalThis as unknown as { prisma: PrismaClientType }

function createPrismaClient(): PrismaClientType {
  // Importación dinámica para evitar la inicialización en tiempo de compilación (build)
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PrismaClient } = require('@prisma/client') as { PrismaClient: new (opts?: { datasourceUrl?: string }) => PrismaClientType }
  return new PrismaClient({
    datasourceUrl: process.env.DATABASE_URL,
  })
}

export function getPrisma(): PrismaClientType {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient()
  }
  return globalForPrisma.prisma
}

// Proxy para acceso idéntico al PrismaClient estándar, con init lazy
export const prisma = new Proxy({} as PrismaClientType, {
  get(_target, prop) {
    const client = getPrisma()
    const val = (client as unknown as Record<string | symbol, unknown>)[prop]
    return typeof val === 'function' ? (val as (...args: unknown[]) => unknown).bind(client) : val
  },
})

export default prisma
