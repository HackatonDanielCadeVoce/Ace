import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

// base relativa: o app funciona em qualquer subpasta (GitHub Pages, servidor da Prefeitura, etc.).
// As rotas usam hash (#/mapa), então não é preciso configurar o servidor.
export default defineConfig({
  base: './',
  server: { proxy: { '/api/simulacao-inundacao': 'http://127.0.0.1:3000' } },
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registramos em src/main.tsx
      includeAssets: ['icone.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'NEXO · Defesa Civil de Pelotas',
        short_name: 'NEXO',
        description:
          'Alertas, abrigos, mapa de riscos e pedido de laudo da Defesa Civil de Pelotas. Funciona sem internet.',
        lang: 'pt-BR',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#0A2E5C',
        background_color: '#F3F5F8',
        categories: ['utilities', 'weather', 'government'],
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icone.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        // App shell completo (inclui o código do mapa e a fonte) fica salvo na instalação.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Tiles do OpenStreetMap vistos com internet ficam disponíveis sem internet.
            urlPattern: /^https:\/\/tile\.openstreetmap\.org\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'nexo-tiles-osm',
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 14 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Backend futuro (ver src/api.ts): rede primeiro, cache se cair.
            urlPattern: /\/api\//,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'nexo-api',
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 * 7 },
            },
          },
        ],
      },
    }),
  ],
  build: {
    target: 'es2019',
    // Leaflet fica num pedaço separado, carregado só quando a pessoa abre o mapa.
    chunkSizeWarningLimit: 200,
  },
});
