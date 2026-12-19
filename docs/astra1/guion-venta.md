# Prueba de venta: gancho, portada y guion de 15 segundos

**Gancho:** ¿Cuánto cuestan 30 gafetes puestos en tu oficina?

Todo con datos ficticios («Empresa Ficticia», «Ana Martínez», foto de silueta). No usar fotos ni nombres reales.

## Variante de portada (para probar contra la actual)

- **Título:** ¿Cuánto cuestan 30 gafetes puestos en tu oficina?
- **Bajada:** Cotízalos en línea y ve el total con envío e IVA al momento. Sin llamadas ni correos.
- **Acción:** Cotizar 30 gafetes → `/cotizar` (la misma acción que en el anuncio).
- **Prueba:** 30 gafetes de PVC a una cara: $1,170 de gafetes, $199 de envío, $219.04 de IVA, **$1,588.04 en total**. Envío gratis desde $1,500 de gafetes antes de IVA.

Las cifras salen de `src/lib/precios.ts`: si cambian, cambian aquí.

## Guion vertical, 15 segundos

| Segundos | Imagen | Texto en pantalla / voz |
|---|---|---|
| 0–3 | Escritorio con gafetes hechos a mano, uno chueco | «¿Cuánto cuestan 30 gafetes puestos en tu oficina?» |
| 3–11 | Captura del cotizador: escribe 30 → aparece el total; cambia a Vuelta en la vista del gafete; sube un Excel ficticio y se ven las vistas previas | «Escribe cuántos. Ve el total con envío e IVA. Revisa cada gafete antes de pagar.» |
| 11–15 | Gafi celebra junto a «Pedido pagado» (pantalla de prueba) | «$1,588.04, 30 gafetes, a todo México. Cotiza en lagafeteria.com» |

## Cómo grabarlo

En el entorno de prueba (sin Stripe real), con la cuenta de prueba y el Excel `pruebas/equipo-de-prueba.xlsx` de la carpeta del proyecto. Ocultar cualquier dato de clientes. No publicar ni comprar pauta.
