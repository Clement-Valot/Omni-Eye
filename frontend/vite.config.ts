import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'
import { resolveAppVersion } from './scripts/app-version'

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(resolveAppVersion()),
  },
  plugins: [
    react(),
    // PWA : manifest + service worker Workbox (precache de l'interface).
    // Les données ne sont JAMAIS mises en cache : /api/* reste réseau seul
    // (données privées, toujours fraîches, et pas de jeton servi depuis un cache).
    VitePWA({
      // La nouvelle version attend un clic sur « Recharger » (PwaStatus) :
      // un rechargement automatique ferait perdre une saisie en cours.
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        id: '/',
        name: 'Omni Eye',
        short_name: 'Omni Eye',
        description: 'Suivi personnel : sport, santé, finances, objectifs.',
        lang: 'fr',
        start_url: '/dashboard',
        scope: '/',
        display: 'standalone',
        background_color: '#f9fafb',
        theme_color: '#0284c7',
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Notifications push : public/push-sw.js.
        importScripts: ['/push-sw.js'],
        globIgnores: ['push-sw.js'],
        cleanupOutdatedCaches: true,
        // Navigation hors ligne → index.html, sauf l'API (callback bancaire
        // compris, qui doit toujours atteindre le Worker).
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts-stylesheets' },
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.gstatic.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8787', // wrangler dev (backend/)
        changeOrigin: true,
      },
    },
  },
})
