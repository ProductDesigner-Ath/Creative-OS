import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {fileURLToPath} from 'node:url';

const ui = fileURLToPath(new URL('../../packages/ui', import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {'@ui': `${ui}/src/index.js`, '@ui-assets': `${ui}/assets`},
    // packages/ui has no node_modules of its own: resolve its imports from this app.
    dedupe: ['react', 'react-dom', 'motion', 'radix-ui', 'lucide-react', 'clsx', 'tailwind-merge', 'class-variance-authority'],
  },
  server: {host: '127.0.0.1', port: 47840, strictPort: true, fs: {allow: ['..', ui]}},
  preview: {host: '127.0.0.1', port: 47840, strictPort: true},
  // Shared chunk = React + Motion + Radix + the UI kit; screens are split per route.
  build: {chunkSizeWarningLimit: 600},
});
