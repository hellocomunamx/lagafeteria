# Pantalla de inicio: widget y accesos rápidos

## Estado

- **Web (hecho):** el manifiesto (`src/app/manifest.ts`) declara dos accesos rápidos, Cotizar (`/cotizar?origen=acceso-rapido`) y Mis pedidos (`/cuenta/pedidos`). Aparecen al mantener presionado el ícono del sitio instalado en Android (Chrome) y en escritorio (Chrome y Edge). iOS no muestra accesos rápidos de sitios web.
- **Mis pedidos** requiere sesión: sin ella, `requerirEmpresa` manda a `/entrar`. El acceso no muestra datos de entrega ni ejecuta acciones: solo abre una pantalla.
- **Widget nativo (bloqueado):** LaGafetería no tiene app en App Store ni Google Play. Un sitio por sí solo no instala un widget. Los ejemplos del paquete (WidgetKit mediano y AppWidgetProvider) quedan como referencia; no se copiaron al repo.

## Para hacerlo nativo, falta

1. Decidir la app anfitriona (una sola ficha por tienda; no crear una segunda).
2. Apple: Team ID y bundle id definitivos para `/.well-known/apple-app-site-association` (Universal Links).
3. Android: package name y huella SHA-256 del certificado de firma para `/.well-known/assetlinks.json` (App Links).
4. Probar en dispositivo físico: apertura en frío y en caliente, sesión cerrada, dos cuentas, sin conexión y fuente ampliada.

Sin esos datos no se publican archivos `.well-known`: con datos inventados, iOS y Android los rechazan.
