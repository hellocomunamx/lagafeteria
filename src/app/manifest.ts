import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${site.nombre}: gafetes y credenciales`,
    short_name: site.nombre,
    description: site.descripcionCorta,
    lang: site.idioma,
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#e63b2e",
    icons: [
      { src: "/marca/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/marca/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    // Accesos rápidos al instalar el sitio (Android y escritorio; mantener
    // presionado el ícono). Son los mismos dos destinos del widget de inicio.
    // Solo abren una pantalla: nunca pagan ni muestran datos de entrega.
    shortcuts: [
      {
        name: "Cotizar gafetes y credenciales",
        short_name: "Cotizar",
        description: "Cotizador en línea con el precio al momento.",
        url: "/cotizar?origen=acceso-rapido",
        icons: [{ src: "/marca/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Mis pedidos",
        short_name: "Mis pedidos",
        description: "El estado de tus pedidos. Pide entrar si no hay sesión.",
        url: "/cuenta/pedidos",
        icons: [{ src: "/marca/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
