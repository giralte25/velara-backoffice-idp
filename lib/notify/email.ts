/**
 * Stub de envío de email.
 * Listo para conectar con Azure Communication Services o SendGrid.
 * Por ahora registra en console y devuelve éxito.
 */

export interface EmailPayload {
  to: string
  subject: string
  body: string
}

export async function sendEmail(payload: EmailPayload): Promise<{ sent: boolean; provider: string }> {
  // TODO: integrar con Azure Communication Services:
  // const { EmailClient } = await import('@azure/communication-email')
  // const client = new EmailClient(process.env.AZURE_COMMUNICATION_CONNECTION_STRING!)
  // await client.beginSend({ senderAddress: 'noreply@velara.es', recipients: { to: [{ address: payload.to }] }, content: { subject: payload.subject, plainText: payload.body } })

  console.log('[email:stub]', payload.subject, '→', payload.to)
  return { sent: true, provider: 'stub' }
}

export async function notifyReviewNeeded(to: string, documentFilename: string, discrepancies: string[]) {
  return sendEmail({
    to,
    subject: `[Velara IDP] Revisión requerida: ${documentFilename}`,
    body: `El documento "${documentFilename}" requiere revisión manual.\n\nDiscrepancias:\n${discrepancies.map(d => `- ${d}`).join('\n')}\n\nAccede a la plataforma para revisar: https://velara-backoffice-idp.vercel.app`,
  })
}

export async function notifyPaymentDue(to: string, invoiceNumber: string, dueDate: Date, amount: number) {
  return sendEmail({
    to,
    subject: `[Velara IDP] Vencimiento próximo: ${invoiceNumber}`,
    body: `La factura ${invoiceNumber} por importe ${amount.toFixed(2)}€ vence el ${dueDate.toLocaleDateString('es-ES')}.\n\nRevisa y aprueba para no incurrir en penalizaciones.`,
  })
}
