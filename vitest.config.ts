import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'packages/*/src/**/*.test.{ts,tsx}',
      'apps/desktop/src/**/*.test.{ts,tsx}',
      'tools/i18n/*.test.ts',
    ],
    environment: 'node',
    setupFiles: ['tools/test/vitest.setup.ts'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
    coverage: {
      provider: 'v8',
      include: ['packages/core/src/**/*.ts'],
      exclude: ['**/*.test.ts', 'packages/core/src/index.ts'],
      reporter: ['text-summary', 'text'],
      reportsDirectory: 'test-results/coverage',
      // CLAUDE.md §6: at least 90% branch coverage on core.
      thresholds: { branches: 90 },
    },
  },
});
