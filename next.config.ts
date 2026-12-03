import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { SLUG_REDIRECTS } from "./src/data/slug-redirects";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  images: {
    /*
     * Sin Image Optimization de Vercel: las imágenes se sirven tal cual desde
     * la CDN de archivos estáticos, que no consume cuota.
     *
     * El plan Hobby agotó su cuota de optimización y Vercel respondía 402
     * (OPTIMIZED_IMAGE_REQUEST_PAYMENT_REQUIRED) a todo /_next/image: las
     * imágenes salían rotas en todo el sitio. Los ajustes anteriores
     * (`deviceSizes`, `minimumCacheTTL`, `localPatterns`) sólo reducían el
     * consumo; esto lo elimina.
     *
     * El coste es que no hay variantes por ancho ni conversión de formato, así
     * que cada imagen de public/ tiene que subirse ya liviana: WebP y al tamaño
     * en que se muestra (hoy la más pesada en uso ronda los 200 KB). Las
     * portadas firmadas del CMS ya se servían sin optimizar.
     */
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        // Biblioteca de medios de Kontorōru: portadas e imágenes del contenido.
        // URLs firmadas con 24 h de validez, no rutas permanentes.
        protocol: 'https',
        hostname: 'glepekbxevoowijfzywe.supabase.co',
      },
    ],
  },
  /**
   * Los slugs cambiaron al migrar a Kontorōru y las URLs anteriores están
   * indexadas. Sin esto quedan 12 páginas en 404.
   *
   * Van aquí y no en src/middleware.ts a propósito: se resuelven antes de que
   * el middleware corra, así que una redirección no arrastra la comprobación
   * de sesión de Supabase.
   */
  async redirects() {
    return [
      ...SLUG_REDIRECTS.map(({ base, from, to }) => ({
        source: `${base}/${from}`,
        destination: `${base}/${to}`,
        permanent: true,
      })),
      // La v3 pasó a ser la home; los enlaces viejos a /v3 siguen funcionando.
      { source: "/v3", destination: "/", permanent: true },
      { source: "/v3/products/:slug", destination: "/products/:slug", permanent: true },
    ];
  },
};

export default withNextIntl(nextConfig);
