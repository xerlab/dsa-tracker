import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const SETTINGS_ROWS = fileURLToPath(new URL('./gallery/settingsProblems.ts', import.meta.url));

/** The prototype's Settings view reads sheet rows with each code once per level (see settingsProblems.ts). */
const settingsRows: Plugin = {
  name: 'dsa-settings-rows',
  enforce: 'pre',
  resolveId(source, importer) {
    if (
      source === '../data/problems' &&
      importer?.replace(/\\/g, '/').endsWith('/prototype/src/explore/Settings.tsx')
    )
      return SETTINGS_ROWS;
    return null;
  },
};

// Dev server for the component gallery (P2.5). Serves tools/visual/gallery; may read the prototype source.
export default defineConfig({
  root: fileURLToPath(new URL('./gallery', import.meta.url)),
  plugins: [settingsRows, react()],
  // The prototype's explore components read the fixture history through this alias (see fixtureHistory.ts).
  resolve: {
    alias: [
      {
        find: /^\.\.\/data\/history$/,
        replacement: fileURLToPath(new URL('./gallery/fixtureHistory.ts', import.meta.url)),
      },
    ],
  },
  server: { port: 1430, strictPort: true, fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] } },
  clearScreen: false,
});
