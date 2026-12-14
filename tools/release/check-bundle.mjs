#!/usr/bin/env node
/**
 * P9.4: no mock data or test harness in a release build (`docs/technical/prototype-gaps.md`).
 * Run after `vite build` (apps/desktop/dist): fails if any prototype-only or test-only marker is
 * in the shipped JavaScript.
 *
 * Usage: node tools/release/check-bundle.mjs [distDir]
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dist = process.argv[2] ?? 'apps/desktop/dist/assets';
const FORBIDDEN = [
  // Test plumbing from @dsa/core (the dev-only web preview).
  ['in-memory store', /MemoryDomainStore|recordedEvents/],
  ['manual test clock', /2026-12-07T19:00:00\.000\+02:00|`boot-1`/],
  ['fake platform', /os:`web`|os:"web"|os:'web'/],
  // Prototype-only content (prototype-gaps.md §1–2).
  ['generated history', /gen_history|seed 42/],
  ['fixed "today"', /7 Dec 2026/],
  ['seed challenges', /Graph in C1/],
  ['simulator', /useAttemptSim|Simulate WA|TaskbarMock/],
  ['test harness', /\bSpeed 1×|\+10 min|rules table/],
  ['URL test switches', /[?&](theme|problems|settings)=/],
  // Debug-only shell seams must never reach the page.
  ['debug env seams', /DSA_(DATA_DIR|STUB_OPENER|TRAY_LOG|NOTIFY_LOG|PERF_LOG)/],
];

const files = readdirSync(dist).filter((f) => f.endsWith('.js'));
if (!files.length) {
  console.error(`no JavaScript in ${dist}: build first (npm run build:web)`);
  process.exit(2);
}
const hits = [];
for (const f of files) {
  const src = readFileSync(join(dist, f), 'utf8');
  for (const [what, re] of FORBIDDEN) {
    const m = src.match(re);
    if (m) hits.push(`${f}: ${what}: …${src.slice(Math.max(0, m.index - 40), m.index + 40)}…`);
  }
}
if (hits.length) {
  console.error(`release bundle carries test or prototype code:\n${hits.join('\n')}`);
  process.exit(1);
}
console.log(`release bundle clean: ${files.length} file(s), ${FORBIDDEN.length} checks`);
