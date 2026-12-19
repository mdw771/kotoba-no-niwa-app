import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
const base = process.env.PAGES_BASE || '/kotoba-no-niwa/'
export default defineConfig({
  base,
  build: { target: 'es2022' },
  plugins: [
    react(),
    {
      name: 'production-csp',
      apply: 'build',
      transformIndexHtml(html) {
        return html.replace(
          '<head>',
          `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://api.notion.com; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'">`,
        )
      },
    },
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        name: 'ことばの庭 · Kotoba no Niwa',
        short_name: 'ことばの庭',
        scope: base,
        start_url: base,
        theme_color: '#f8f7f1',
        background_color: '#f8f7f1',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,webp,png,webmanifest}'],
        cleanupOutdatedCaches: true,
        navigateFallback: base + 'index.html',
        navigateFallbackAllowlist: [new RegExp('^' + base)],
        runtimeCaching: [],
      },
    }),
  ],
})
