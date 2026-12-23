import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves this repo from /coffee-timer/. Set BASE_PATH=/ for a root domain.
const base = process.env.BASE_PATH ?? '/coffee-timer/';

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // "prompt" so an update can never reload the page in the middle of a brew.
      registerType: 'prompt',
      includeAssets: ['icons/*.png', 'favicon.svg'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        cleanupOutdatedCaches: true,
      },
      manifest: {
        id: base,
        name: 'PourLog',
        short_name: 'PourLog',
        description: 'Pour-over brew timer and grind dial-in log.',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0d0e0f',
        theme_color: '#0d0e0f',
        icons: [
          { src: 'icons/chemex-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/chemex-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/chemex-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
