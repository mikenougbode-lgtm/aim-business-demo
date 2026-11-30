import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['logo.svg'],
      manifest: {
        name: 'AIM Business',
        short_name: 'AIM Business',
        description: 'Ventes, stock et clients pour les PME, même sans internet.',
        lang: 'fr',
        theme_color: '#111111',
        background_color: '#f6f1e7',
        display: 'standalone',
        start_url: '/',
        icons: [{ src: 'logo.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }]
      }
    })
  ]
});
