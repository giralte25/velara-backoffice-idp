import type { ExtractedData } from '@/lib/ai/schemas'
import type { MatchingResult } from '@/lib/matching'

export interface SapExportPayload {
  documentId: string
  docType: string
  exportedAt: string
  idocType: string
  sapPayload: Record<string, unknown>
  status: 'MOCK' | 'SENT'
}

export function buildSapPayload(
  documentId: string,
  docType: string,
  data: ExtractedData,
  matching: MatchingResult,
): SapExportPayload {
  const exportedAt = new Date().toISOString()

  if (docType === 'INVOICE') {
    const inv = data as { invoiceNumber: string; invoiceDate: string; supplier: { name: string; taxId?: string }; total: number; currency: string; lines: unknown[] }
    return {
      documentId,
      docType,
      exportedAt,
      idocType: 'INVOIC02',
      sapPayload: {
        IDOC: {
          EDI_DC40: { IDOCTYP: 'INVOIC02', MESTYP: 'INVOIC', DOCNUM: documentId },
          E1EDKT1: { TDID: 'Z001', TDLINE: `Factura ${inv.invoiceNumber}` },
          E1EDK01: {
            BELNR: inv.invoiceNumber,
            BLDAT: inv.invoiceDate.replace(/-/g, ''),
            LIFNR: inv.supplier.taxId,
            WAERS: inv.currency,
            WRBTR: inv.total,
            EBELN: matching.poNumber,
          },
          E1EDP01: inv.lines,
        },
      },
      status: 'MOCK',
    }
  }

  if (docType === 'DELIVERY_NOTE') {
    const dn = data as { deliveryNoteNumber: string; deliveryDate: string; supplier: { name: string }; lines: unknown[] }
    return {
      documentId,
      docType,
      exportedAt,
      idocType: 'DESADV01',
      sapPayload: {
        IDOC: {
          EDI_DC40: { IDOCTYP: 'DESADV01', MESTYP: 'DESADV', DOCNUM: documentId },
          E1EDL20: {
            VBELN: dn.deliveryNoteNumber,
            LFART: 'LF',
            LFDAT: dn.deliveryDate.replace(/-/g, ''),
            EBELN: matching.poNumber,
          },
          E1EDP01: dn.lines,
        },
      },
      status: 'MOCK',
    }
  }

  // RETURN
  const ret = data as { returnDate: string; supplier: { name: string }; reason: string; totalCredit?: number; lines: unknown[] }
  return {
    documentId,
    docType,
    exportedAt,
    idocType: 'RETURNS01',
    sapPayload: {
      IDOC: {
        EDI_DC40: { IDOCTYP: 'RETURNS01', MESTYP: 'RETURNS', DOCNUM: documentId },
        E1EDRT01: {
          REDAT: ret.returnDate.replace(/-/g, ''),
          GRUND: ret.reason,
          LIFNR: (data as { supplier: { taxId?: string } }).supplier.taxId,
          WRBTR: ret.totalCredit ?? 0,
          EBELN: matching.poNumber,
        },
        E1EDP01: ret.lines,
      },
    },
    status: 'MOCK',
  }
}
