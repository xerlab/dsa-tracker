import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Tauri expects a fixed port in dev and fails if it's taken.
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: { port: 1420, strictPort: true },
  envPrefix: ['VITE_', 'TAURI_ENV_'],
  build: {
    target: 'es2022',
    // Tauri on Windows (WebView2) and Linux (WebKitGTK 4.1) both support ES2022.
    sourcemap: false,
    outDir: 'dist',
    emptyOutDir: true,
  },
});
