import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// Dev server for the component gallery (P2.5). Serves tools/visual/gallery; may read the prototype source.
export default defineConfig({
  root: fileURLToPath(new URL('./gallery', import.meta.url)),
  plugins: [react()],
  server: { port: 1430, strictPort: true, fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] } },
  clearScreen: false,
});
