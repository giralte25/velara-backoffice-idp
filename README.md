# Velara Group – Back-Office IDP

**Intelligent Document Processing** para el back-office de Velara Group.  
Automatiza el procesamiento de facturas de proveedores, albaranes y devoluciones mediante IA.

## Qué hace

1. El administrativo sube un documento (PDF o imagen) a la bandeja de entrada.
2. La IA (GPT-4o vía Azure OpenAI) **clasifica** el tipo de documento.
3. La IA **extrae** todos los campos relevantes con esquemas tipados (Zod).
4. El motor de **matching** compara contra el pedido de compra en la BD.
5. Si todo cuadra y la confianza es alta → **auto-aprobado** (sin tocar).
6. Si hay discrepancias → entra en la cola de **revisión humana** (HITL).
7. El revisor aprueba/rechaza desde la pantalla side-by-side.
8. Al aprobar → **exportación a SAP** (payload IDoc simulado en MVP, real en producción).

## Stack

| Capa | Tecnología |
|------|-----------|
| Frontend + Backend | Next.js 16 (App Router) + TypeScript |
| Estilos | TailwindCSS 4 |
| IA / LLM | Vercel AI SDK (`ai`) + `@ai-sdk/azure` (Azure OpenAI GPT-4o) |
| Extracción estructurada | `generateObject` + Zod schemas |
| HTTP | axios |
| Base de datos | Prisma + SQLite (desarrollo) |
| Mock | Modo sin Azure para desarrollo/demo |

## Inicio rápido

```bash
# 1. Instalar dependencias
npm install

# 2. Configurar variables de entorno
cp .env.example .env
# Edita .env y pon tus credenciales Azure OpenAI,
# o deja USE_MOCK_AI=true para demo sin Azure

# 3. Crear base de datos y seed
npx prisma db push
npx ts-node --compiler-options '{"module":"CommonJS"}' prisma/seed.ts
# En Windows PowerShell:
# $env:TS_NODE_COMPILER_OPTIONS='{"module":"CommonJS"}'; npx ts-node prisma/seed.ts

# 4. Arrancar en desarrollo
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

## Variables de entorno

```env
# Azure OpenAI (solo si USE_MOCK_AI=false)
AZURE_OPENAI_ENDPOINT=https://TU_RECURSO.openai.azure.com/
AZURE_OPENAI_API_KEY=tu-api-key
AZURE_OPENAI_DEPLOYMENT=gpt-4o

# Modo demo sin Azure
USE_MOCK_AI=true

# Base de datos
DATABASE_URL="file:./dev.db"
```

## Estructura del proyecto

```
├── app/
│   ├── page.tsx                  # Bandeja de entrada (inbox)
│   ├── review/[id]/page.tsx      # Pantalla de revisión humana
│   └── api/
│       ├── ingest/route.ts       # POST /api/ingest (subir documento)
│       └── documents/
│           ├── route.ts          # GET /api/documents (lista)
│           └── [id]/
│               ├── route.ts      # GET/PATCH /api/documents/:id
│               ├── approve/      # POST → aprobar
│               ├── reject/       # POST → rechazar
│               └── export/       # POST → exportar a SAP
├── lib/
│   ├── ai/
│   │   ├── schemas.ts            # Zod schemas por tipo de documento
│   │   ├── extract.ts            # Clasificación + extracción con AI SDK
│   │   ├── client.ts             # Cliente Azure OpenAI
│   │   └── mock.ts               # Datos mock para demo
│   ├── matching/index.ts         # Motor de matching vs pedido
│   ├── sap/export.ts             # Export mock IDoc/JSON para SAP
│   ├── prisma.ts                 # Cliente Prisma (singleton)
│   └── types.ts                  # Tipos compartidos UI/API
├── prisma/
│   ├── schema.prisma             # Modelos de datos
│   └── seed.ts                   # Datos iniciales
└── data/samples/                 # Documentos de ejemplo para demo
```

## Flujo de datos

```
Subida → /api/ingest
  → classifyDocument() [IA]
  → extractDocument() [IA + Zod]
  → matchInvoice/matchDeliveryNote/matchReturn() [reglas]
  → Document.create() [Prisma/SQLite]
  → status: AUTO_APPROVED | NEEDS_REVIEW

Revisión humana → /review/:id
  → GET /api/documents/:id
  → Side-by-side: documento + datos extraídos + matching
  → POST /api/documents/:id/approve|reject

Exportación → POST /api/documents/:id/export
  → buildSapPayload() → IDoc mock JSON
  → status: EXPORTED
```

## Camino a producción

- **OCR robusto**: sustituir por Azure AI Document Intelligence (prebuilt-invoice).
- **SAP real**: conector BAPI/IDoc vía RFC o SAP Integration Suite.
- **Ingesta automática**: buzón de correo / EDI → no solo subida manual.
- **Base de datos**: migrar SQLite → Azure SQL / Postgres.
- **Auth**: Azure AD / Entra ID para control de acceso de revisores.
