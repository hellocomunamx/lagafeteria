# Medición: contrato de eventos

Sin cifras simuladas. Fuente, denominador y periodo por métrica. Identificadores seudónimos (folio, id de pedido); nunca correos, nombres, PIN, textos libres ni montos de una persona.

## Lo que ya existe

| Dato | Dónde | Cuándo se registra |
|---|---|---|
| Cotización (`folio`, piezas, modalidad, material, subtotal, total, utm, dispositivo) | tabla `cotizaciones` | Al descargar el PDF o pedirla por correo, una vez por folio |
| Pedido y su estado | `pedidos`, `pedido_eventos` | Cada cambio de estado, desde el aviso firmado de Stripe |
| Aviso de Stripe | `stripe_eventos` (con `estado`, `intentos`) | Una vez por id de evento |
| Conversión de anuncios | Google Ads `cotizacion`, `registro`, `compra` | Navegador; `compra` solo cuando el pedido ya está pagado |

## Métricas

| Métrica | Numerador | Denominador | Excluir |
|---|---|---|---|
| Cotización con total visible → pagado | pedidos pagados cuyo primer pedido llega ≤ 15 días después de una cotización del mismo origen | cotizaciones del periodo | pruebas (correo o empresa de prueba), reintentos del mismo folio |
| Pagos conciliados | pedidos `pagado` con `stripe_eventos.estado = listo` | pedidos `pagado` | |
| Pedidos sin reproceso | pedidos entregados sin reposición por error nuestro | pedidos entregados | |
| Recompra | empresas con 2.º pedido pagado en 90 días | empresas con 1.er pedido pagado | |
| Margen por pedido | total − IVA − envío real − insumos | pedidos pagados | separar reposiciones y clientes nuevos |

Separar siempre clics (Ads), confirmaciones (cotizaciones) y cobros (Stripe). Comparar cohortes del mismo periodo y canal contra el recorrido anterior.

## Falta

- Ligar cotización y pedido: hoy la cotización no guarda la empresa que después compra. Propuesta: guardar el `folio` de la última cotización en el navegador y enviarlo al crear el pedido (sin datos personales).
- Costo real de envío por pedido (Envia.com) para el margen.
