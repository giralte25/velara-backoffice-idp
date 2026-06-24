# Documentos de ejemplo para demo

Coloca aquí tus documentos reales para probar la herramienta:

- `factura_ejemplo.pdf` — Factura de proveedor (para probar extracción INVOICE)
- `albaran_ejemplo.pdf` — Albarán de entrega (para probar DELIVERY_NOTE)
- `devolucion_ejemplo.pdf` — Solicitud de devolución (para probar RETURN)

## Para el modo MOCK (sin Azure)

Con `USE_MOCK_AI=true` en el `.env`, la herramienta no necesita documentos reales.
Sube cualquier archivo PDF o imagen y la IA simulada devolverá datos de ejemplo:

- Archivos que contengan "albaran" o "delivery" en el nombre → se clasifican como Albarán
- Archivos que contengan "devolucion" o "return" → se clasifican como Devolución
- Cualquier otro archivo → se clasifica como Factura

## Pedidos de referencia pre-cargados

| Nº Pedido      | Proveedor               | Importe  |
|----------------|-------------------------|----------|
| PO-2025-0412   | Suministros Hogar SL    | 4.850 €  |
| PO-2025-0398   | DecorTextil SA          | 7.200 €  |
| PO-2025-0445   | Mobiliario Mediterráneo | 12.400 € |
