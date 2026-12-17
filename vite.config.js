import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';

let adminBuildId = 'development';
try { adminBuildId = JSON.parse(readFileSync(resolve(process.cwd(), 'public/admin-version.json'), 'utf8')).buildId; }
catch { /* The first production build creates the version file. */ }

export default defineConfig({
  plugins: [react()],
  define: { __ADMIN_BUILD_ID__: JSON.stringify(adminBuildId) },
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
        admin: resolve(process.cwd(), 'admin-key.html'),
      },
    },
  },
});
