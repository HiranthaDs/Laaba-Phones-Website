import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2020',
    // MapLibre's Vite-minified worker throws during production tile rendering.
    // Keep the production JS unminified so the 3D map works on Cloudflare.
    minify: false,
    sourcemap: true,
    chunkSizeWarningLimit: 750,
    rollupOptions: {
      input: {
        storefront: resolve(process.cwd(), 'index.html'),
        customerGallery: resolve(process.cwd(), 'customer-gallery.html'),
        admin: resolve(process.cwd(), 'admin-key.html'),
      },
    },
  },
});
