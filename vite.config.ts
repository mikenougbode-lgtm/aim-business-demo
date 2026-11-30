import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Sur GitHub Pages l'application vit dans /aim-business-demo/
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['aim-mark.png', 'aim-logo.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'AIM Business',
        short_name: 'AIM Business',
        description: 'Ventes, stock et clients pour les PME, même sans internet.',
        lang: 'fr',
        theme_color: '#111111',
        background_color: '#f6f1e7',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      }
    })
  ]
});
