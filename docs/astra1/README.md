# Paquete Astra1: qué se aplicó (19 dic 2026)

Cada etapa es un commit independiente. Para revertir una sin tocar las demás:
`git revert <commit>`. Ninguna borra datos.

| Etapa | Commit | Qué hace | Pruebas |
|---|---|---|---|
| 1. Cobro doble | «Proteger el cobro…» | Cada aviso de Stripe se aparta antes de procesarse; reintento tras interrupción; un solo aviso por segundo cobro; no se abre un segundo cobro al volver antes que el aviso; avisos por conciliar en `/8admins/pedidos`. | `pruebas/cobro-doble.test.ts` (10) |
| 2. Cotizador | «Cotizador: envío, plazo…» | «Antes de pagar» en cotizador y PDF; frente/vuelta, marcas de corte y regla. | `pruebas/cotizacion.test.ts` (8) |
| 3. Gafi | «Gafi, el gafete amarillo…» | Personaje propio; bienvenida en `/cuenta`, ayuda en el cotizador, confirmación en el pedido pagado. | `pruebas/ayuda.test.ts` (2) |
| 4. Accesos rápidos | «Accesos rápidos…» | `shortcuts` en el manifiesto: Cotizar y Mis pedidos. Widget nativo documentado en `widget.md`. | manual |
| 5. Venta, SEO y medición | «Guion de venta…» | `guion-venta.md`, `medicion.md`, `scripts/revisar-seo.mjs`. | `node scripts/revisar-seo.mjs <url>` |

Correr las pruebas: `npm run test:pagos` (Stripe y Supabase simulados en memoria; nada sale a internet).

## SQL antes de publicar la etapa 1

`supabase/migrations/20261219000000_stripe_eventos_estado.sql`, en el editor de Supabase. Sin él, el webhook sigue funcionando como antes (está probado), pero sin el apartado previo ni el panel de conciliación.

Revertir el SQL (opcional, no borra avisos): `alter table public.stripe_eventos drop column estado, drop column intentos, drop column resultado, drop column error, drop column actualizado_en;`

## Lo que se encontró en el cobro (evidencia: pruebas con el código anterior)

- **Dos copias del mismo aviso en paralelo:** el código anterior ya dejaba un solo pago y un solo correo (el cambio de estado es condicional), pero las dos copias se procesaban. Ahora una responde 409 y Stripe la reintenta.
- **Interrupción después de marcar el pago:** con el código anterior, la compra quedaba pagada **sin abonar las piezas** y el reintento respondía «ya pagado». Ahora el reintento termina el abono (idempotente) sin repetir correos.
- **Segundo cobro real** (tarjeta y luego la ficha de OXXO): el aviso interno podía repetirse con cada aviso de Stripe del mismo cobro. Ahora se avisa una vez por cobro. Nunca se devuelve dinero solo.
- **Volver del pago antes que el aviso:** el pedido seguía «por pagar» y mostraba **Pagar** y **Cancelar**; si se pulsaba, se abría un segundo cobro. Ahora se consulta la sesión en Stripe: si ya está completa, no se ofrece pagar ni cancelar y la página se actualiza sola.
- Límite conocido: si el proceso muere justo después de marcar el pago, el correo «recibido» al cliente no se reenvía en el reintento (se prefiere no duplicar).

## Bloqueos y dependencias

- Widget nativo de iOS y Android: no hay app nativa del producto. Ver `widget.md`.
- Analítica de embudo (cotización → pago → recompra): hay datos en Supabase, pero no un tablero; contrato en `medicion.md`, sin cifras simuladas.
- Capturas de pantallas con sesión (`/cuenta`, pedido pagado): el entorno de prueba no tiene Supabase; se capturó el componente con datos ficticios.
