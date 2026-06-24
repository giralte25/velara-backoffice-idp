import { PrismaClient } from '@prisma/client'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import path from 'path'

const dbPath = path.resolve(process.cwd(), 'dev.db')
const adapter = new PrismaBetterSqlite3({ url: dbPath })
const prisma = new PrismaClient({ adapter })

async function main() {
  // Proveedores de ejemplo
  const suministrosHogar = await prisma.supplier.upsert({
    where: { taxId: 'B12345678' },
    update: {},
    create: {
      name: 'Suministros Hogar SL',
      taxId: 'B12345678',
      email: 'facturas@suministroshogar.es',
      address: 'Calle Mayor 12, 28001 Madrid',
    },
  })

  const decorTextil = await prisma.supplier.upsert({
    where: { taxId: 'A98765432' },
    update: {},
    create: {
      name: 'DecorTextil SA',
      taxId: 'A98765432',
      email: 'admin@decortextil.com',
      address: 'Pol. Industrial Norte, Nave 5, 50003 Zaragoza',
    },
  })

  const mobiliarioMed = await prisma.supplier.upsert({
    where: { taxId: 'B55566677' },
    update: {},
    create: {
      name: 'Mobiliario Mediterráneo SL',
      taxId: 'B55566677',
      email: 'contabilidad@mobmed.es',
      address: 'Avda. Mar 78, 46001 Valencia',
    },
  })

  // Pedidos de compra abiertos (para matching)
  const po1 = await prisma.purchaseOrder.upsert({
    where: { poNumber: 'PO-2025-0412' },
    update: {},
    create: {
      poNumber: 'PO-2025-0412',
      supplierId: suministrosHogar.id,
      totalAmount: 4850.0,
      currency: 'EUR',
      issueDate: new Date('2025-04-01'),
      expectedDate: new Date('2025-04-20'),
      lines: {
        create: [
          { sku: 'SKU-COJIN-001', description: 'Cojín decorativo lino 50x50', quantity: 200, unitPrice: 8.5, unit: 'UN' },
          { sku: 'SKU-VELA-002', description: 'Vela aromática lavanda 200g', quantity: 300, unitPrice: 5.2, unit: 'UN' },
          { sku: 'SKU-MARCO-003', description: 'Marco foto madera 20x30', quantity: 150, unitPrice: 7.8, unit: 'UN' },
        ],
      },
    },
  })

  const po2 = await prisma.purchaseOrder.upsert({
    where: { poNumber: 'PO-2025-0398' },
    update: {},
    create: {
      poNumber: 'PO-2025-0398',
      supplierId: decorTextil.id,
      totalAmount: 7200.0,
      currency: 'EUR',
      issueDate: new Date('2025-03-15'),
      expectedDate: new Date('2025-04-05'),
      lines: {
        create: [
          { sku: 'SKU-CORTINA-010', description: 'Cortina blackout 140x260', quantity: 100, unitPrice: 32.0, unit: 'UN' },
          { sku: 'SKU-ALFOMBRA-011', description: 'Alfombra kilim 160x230', quantity: 50, unitPrice: 68.0, unit: 'UN' },
          { sku: 'SKU-CAMA-012', description: 'Funda nórdica algodón 150cm', quantity: 80, unitPrice: 28.5, unit: 'UN' },
        ],
      },
    },
  })

  const po3 = await prisma.purchaseOrder.upsert({
    where: { poNumber: 'PO-2025-0445' },
    update: {},
    create: {
      poNumber: 'PO-2025-0445',
      supplierId: mobiliarioMed.id,
      totalAmount: 12400.0,
      currency: 'EUR',
      issueDate: new Date('2025-04-10'),
      expectedDate: new Date('2025-05-01'),
      lines: {
        create: [
          { sku: 'SKU-SILLA-020', description: 'Silla comedor madera natural', quantity: 40, unitPrice: 95.0, unit: 'UN' },
          { sku: 'SKU-MESA-021', description: 'Mesa auxiliar roble 45x45', quantity: 30, unitPrice: 145.0, unit: 'UN' },
          { sku: 'SKU-ESTANTE-022', description: 'Estantería modular 80x30x180', quantity: 20, unitPrice: 220.0, unit: 'UN' },
        ],
      },
    },
  })

  console.log('Seed completado:')
  console.log('  Proveedores:', suministrosHogar.name, decorTextil.name, mobiliarioMed.name)
  console.log('  Pedidos:', po1.poNumber, po2.poNumber, po3.poNumber)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
