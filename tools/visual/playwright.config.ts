import { defineConfig, devices } from '@playwright/test';

/** Visual checks: the component gallery in Chromium (WebView2's engine) and WebKit (WebKitGTK's engine). */
export default defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.ts/,
  outputDir: '../../test-results/visual',
  reporter: [['list']],
  fullyParallel: true,
  use: { baseURL: 'http://localhost:1430', deviceScaleFactor: 1, viewport: { width: 1280, height: 900 } },
  webServer: {
    command: 'npx vite --config tools/visual/vite.config.ts',
    cwd: '../..',
    url: 'http://localhost:1430',
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], deviceScaleFactor: 1 } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], deviceScaleFactor: 1 } },
  ],
});
