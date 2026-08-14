import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Vite doesn't auto-populate process.env from .env for the config file itself —
  // loadEnv() is required to read VITE_ERP_BASE_URL here for the dev proxy target.
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        // globPatterns below already precaches branding/*.png; without this the
        // manifest icons get a second, duplicate precache entry each.
        includeManifestIcons: false,
        manifest: {
          name: 'APPMASI Tenant Portal',
          short_name: 'APPMASI',
          description: 'Lease tenant portal for dues, billing statements, and utility management.',
          theme_color: '#1a3a5c',
          background_color: '#ffffff',
          display: 'standalone',
          start_url: '/',
          icons: [
            { src: '/branding/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/branding/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/branding/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // Defaults don't include woff2, so Inter would fall back to system-ui offline.
          // Only the Latin subset is precached — the Cyrillic/Greek/Vietnamese subsets
          // stay lazy (unicode-range keeps them unrequested for this app's content).
          globPatterns: ['**/*.{js,css,html,ico,png,svg}', '**/inter-latin-wght-normal-*.woff2'],
          // Financial data (dues, payment history) must never be served stale from cache.
          runtimeCaching: [
            {
              urlPattern: /\/api\/.*/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /\/files\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'erpnext-file-attachments',
                expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 7 },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
        },
      }),
    ],
    server: {
      proxy: {
        '/api': {
          target: env.VITE_ERP_BASE_URL || 'http://127.0.0.1:8000',
          changeOrigin: true,
          secure: true,
          configure: (proxy) => {
            // ERPNext flags its session cookies `Secure` (it's served over HTTPS).
            // Browsers only accept those on a secure origin, and http://localhost
            // is exempt but a LAN IP is not — so `npm run dev:host` testing from a
            // phone would silently drop `sid` and bounce straight back to /login.
            // Strip the attribute in the dev proxy only; production serves the PWA
            // from the same HTTPS origin as ERPNext and keeps the flag intact.
            proxy.on('proxyRes', (proxyRes) => {
              const cookies = proxyRes.headers['set-cookie']
              if (cookies) {
                proxyRes.headers['set-cookie'] = cookies.map((c) => c.replace(/;\s*Secure\b/gi, ''))
              }
            })
          },
        },
      },
    },
  }
})
