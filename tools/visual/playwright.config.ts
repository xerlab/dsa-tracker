import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';

/**
 * Visual checks in Chromium (WebView2's engine) and WebKit (WebKitGTK's engine). On Windows with
 * Microsoft Edge installed, a third project runs in Edge itself: Edge and the WebView2 runtime ship
 * the same Chromium build, so it is the engine the app actually renders with (P9.5).
 */
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const withEdge = process.platform === 'win32' && existsSync(EDGE) && process.env.DSA_VISUAL_EDGE !== '0';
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
    ...(withEdge
      ? [{ name: 'webview2', use: { ...devices['Desktop Edge'], channel: 'msedge', deviceScaleFactor: 1 } }]
      : []),
  ],
});
