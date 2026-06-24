/**
 * Auto-inicializa la base de datos SQLite en /tmp (Vercel) o en el directorio
 * local (desarrollo). Crea las tablas y el seed si la BD está vacía.
 * Se llama una sola vez por instancia de función gracias al flag `initialized`.
 */
import Database from 'better-sqlite3'
import path from 'path'

const isVercel = !!process.env.VERCEL
const dbPath   = isVercel ? '/tmp/dev.db' : path.resolve(process.cwd(), 'dev.db')

let initialized = false

export function getDbPath() { return dbPath }

export function ensureDb() {
  if (initialized) return
  initialized = true

  const db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  db.exec(`
    CREATE TABLE IF NOT EXISTS Supplier (
      id        TEXT PRIMARY KEY,
      name      TEXT NOT NULL,
      taxId     TEXT NOT NULL UNIQUE,
      email     TEXT,
      address   TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS PurchaseOrder (
      id           TEXT PRIMARY KEY,
      poNumber     TEXT NOT NULL UNIQUE,
      supplierId   TEXT NOT NULL,
      status       TEXT NOT NULL DEFAULT 'open',
      totalAmount  REAL NOT NULL,
      currency     TEXT NOT NULL DEFAULT 'EUR',
      issueDate    TEXT NOT NULL,
      expectedDate TEXT,
      createdAt    TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (supplierId) REFERENCES Supplier(id)
    );

    CREATE TABLE IF NOT EXISTS POLine (
      id              TEXT PRIMARY KEY,
      purchaseOrderId TEXT NOT NULL,
      sku             TEXT NOT NULL,
      description     TEXT NOT NULL,
      quantity        REAL NOT NULL,
      unitPrice       REAL NOT NULL,
      unit            TEXT NOT NULL DEFAULT 'UN',
      FOREIGN KEY (purchaseOrderId) REFERENCES PurchaseOrder(id)
    );

    CREATE TABLE IF NOT EXISTS Document (
      id              TEXT PRIMARY KEY,
      filename        TEXT NOT NULL,
      mimeType        TEXT NOT NULL,
      fileBase64      TEXT NOT NULL,
      docType         TEXT NOT NULL,
      status          TEXT NOT NULL DEFAULT 'PENDING',
      confidence      REAL,
      supplierId      TEXT,
      purchaseOrderId TEXT,
      extractedData   TEXT,
      matchingResult  TEXT,
      discrepancies   TEXT,
      notes           TEXT,
      processedAt     TEXT,
      createdAt       TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt       TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (supplierId) REFERENCES Supplier(id),
      FOREIGN KEY (purchaseOrderId) REFERENCES PurchaseOrder(id)
    );

    CREATE TABLE IF NOT EXISTS LineItem (
      id          TEXT PRIMARY KEY,
      documentId  TEXT NOT NULL,
      sku         TEXT,
      description TEXT NOT NULL,
      quantity    REAL NOT NULL,
      unitPrice   REAL,
      unit        TEXT,
      vatRate     REAL,
      total       REAL,
      confidence  REAL,
      FOREIGN KEY (documentId) REFERENCES Document(id)
    );

    CREATE TABLE IF NOT EXISTS AuditLog (
      id         TEXT PRIMARY KEY,
      documentId TEXT NOT NULL,
      action     TEXT NOT NULL,
      actor      TEXT NOT NULL DEFAULT 'system',
      details    TEXT,
      createdAt  TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (documentId) REFERENCES Document(id)
    );
  `)

  // Seed solo si no hay proveedores
  const count = (db.prepare('SELECT COUNT(*) as c FROM Supplier').get() as { c: number }).c
  if (count === 0) {
    const insertSupplier = db.prepare(
      `INSERT OR IGNORE INTO Supplier (id, name, taxId, email, address) VALUES (?, ?, ?, ?, ?)`
    )
    const insertPO = db.prepare(
      `INSERT OR IGNORE INTO PurchaseOrder (id, poNumber, supplierId, totalAmount, currency, issueDate, expectedDate) VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    const insertLine = db.prepare(
      `INSERT OR IGNORE INTO POLine (id, purchaseOrderId, sku, description, quantity, unitPrice, unit) VALUES (?, ?, ?, ?, ?, ?, ?)`
    )

    const s1id = 'supplier-1'; insertSupplier.run(s1id, 'Suministros Hogar SL', 'B12345678', 'facturas@suministroshogar.es', 'Calle Mayor 12, 28001 Madrid')
    const s2id = 'supplier-2'; insertSupplier.run(s2id, 'DecorTextil SA', 'A98765432', 'admin@decortextil.com', 'Pol. Industrial Norte, Nave 5, 50003 Zaragoza')
    const s3id = 'supplier-3'; insertSupplier.run(s3id, 'Mobiliario Mediterráneo SL', 'B55566677', 'contabilidad@mobmed.es', 'Avda. Mar 78, 46001 Valencia')

    const po1id = 'po-1'; insertPO.run(po1id, 'PO-2025-0412', s1id, 4850.0, 'EUR', '2025-04-01', '2025-04-20')
    insertLine.run('pol-1', po1id, 'SKU-COJIN-001', 'Cojín decorativo lino 50x50', 200, 8.5, 'UN')
    insertLine.run('pol-2', po1id, 'SKU-VELA-002', 'Vela aromática lavanda 200g', 300, 5.2, 'UN')
    insertLine.run('pol-3', po1id, 'SKU-MARCO-003', 'Marco foto madera 20x30', 150, 7.8, 'UN')

    const po2id = 'po-2'; insertPO.run(po2id, 'PO-2025-0398', s2id, 7200.0, 'EUR', '2025-03-15', '2025-04-05')
    insertLine.run('pol-4', po2id, 'SKU-CORTINA-010', 'Cortina blackout 140x260', 100, 32.0, 'UN')
    insertLine.run('pol-5', po2id, 'SKU-ALFOMBRA-011', 'Alfombra kilim 160x230', 50, 68.0, 'UN')
    insertLine.run('pol-6', po2id, 'SKU-CAMA-012', 'Funda nórdica algodón 150cm', 80, 28.5, 'UN')

    const po3id = 'po-3'; insertPO.run(po3id, 'PO-2025-0445', s3id, 12400.0, 'EUR', '2025-04-10', '2025-05-01')
    insertLine.run('pol-7', po3id, 'SKU-SILLA-020', 'Silla comedor madera natural', 40, 95.0, 'UN')
    insertLine.run('pol-8', po3id, 'SKU-MESA-021', 'Mesa auxiliar roble 45x45', 30, 145.0, 'UN')
    insertLine.run('pol-9', po3id, 'SKU-ESTANTE-022', 'Estantería modular 80x30x180', 20, 220.0, 'UN')
  }

  db.close()
}
