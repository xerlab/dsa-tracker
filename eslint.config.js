// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

/**
 * Platform isolation (CLAUDE.md §4, architecture.md §2 rule 1):
 * `core`, `ui` and `design-system` must never import Tauri or OS/Node APIs.
 * Platform access goes through the `PlatformServices` interface only.
 */
const PLATFORM_IMPORTS = {
  patterns: [
    {
      group: ['@tauri-apps/*'],
      message: 'Use the PlatformServices interface; Tauri lives in apps/desktop only.',
    },
    { group: ['node:*'], message: 'Shared packages must not use Node/OS APIs.' },
  ],
  paths: [
    'fs',
    'path',
    'os',
    'child_process',
    'process',
    'electron',
    'worker_threads',
    'net',
    'http',
    'https',
  ].map((name) => ({ name, message: 'Shared packages must not use Node/OS APIs.' })),
};

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/target/**',
      'prototype/**',
      'design-reference/**',
      'apps/desktop/src-tauri/**',
      'coverage/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    files: ['packages/core/**', 'packages/ui/**', 'packages/design-system/**'],
    rules: { 'no-restricted-imports': ['error', PLATFORM_IMPORTS] },
  },
  {
    // Node-side tooling (importer scripts, configs) may use Node APIs.
    files: ['*.config.{js,ts}', 'packages/catalog/scripts/**', 'tools/**'],
    languageOptions: { globals: { ...globals.node } },
  },
);
