/**
 * Whole-flyout parity (P6.7, testing-strategy.md §2): the production App in test mode (gallery/app.html,
 * the prototype's fixture replayed as real events) against the prototype's own Explore page, for the
 * reference shots 01 (expanded, default), 02 (collapsed), 03 (watch-first circle hover) and 04 (all
 * three lesson videos marked watched: Ready with the countdown target). Same theme, same click path, same pixels.
 * Both sides use the consistent fixture of gallery/fixtureHistory.ts.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

const DIFF_DIR = join(import.meta.dirname, '../../test-results/visual/flyout-diffs');
const EVIDENCE = process.env.DSA_EVIDENCE_DIR;

async function open(page: Page, url: string, flyout: string): Promise<Locator> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 1500 });
  await page.goto(url);
  const el = page.locator(flyout).first();
  await el.locator('button[aria-label="Collapse history"]').waitFor();
  await page.evaluate(() => document.fonts.ready);
  return el;
}

const SHOTS: [string, (root: Locator, page: Page) => Promise<void>][] = [
  ['01-tray-expanded-default', async (_r, pg) => pg.mouse.move(2, 2)],
  [
    '02-tray-collapsed-ready-watch-first',
    async (r, pg) => {
      await r.locator('button[aria-label="Collapse history"]').click();
      await pg.mouse.move(2, 2);
      await pg.waitForTimeout(500);
    },
  ],
  [
    '03-watch-first-circle-hover',
    async (r, pg) => {
      await r.locator('button[aria-label^="Mark “"]').first().hover();
      await pg.waitForTimeout(400);
    },
  ],
  [
    '04-ready-countdown-target',
    async (r, pg) => {
      for (let i = 0; i < 3; i++) {
        await r.locator('button[aria-label^="Mark “"]').first().click();
        await pg.waitForTimeout(500);
      }
      await pg.mouse.move(2, 2);
      await pg.waitForTimeout(250);
    },
  ],
];

for (const theme of ['light', 'dark'] as const) {
  test(`the app's flyout matches the prototype's (${theme})`, async ({ browser }, info) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext({ deviceScaleFactor: 1 });
    const ours = await ctx.newPage();
    const proto = await ctx.newPage();
    const a = await open(ours, `/app.html?theme=${theme}`, 'main.app > [class*="flyout"]');
    const b = await open(
      proto,
      `/explore.html?theme=${theme}`,
      '#live [class*="trayCol"] > [class*="flyout"]',
    );
    const failures: string[] = [];
    for (const [id, step] of SHOTS) {
      await ours.bringToFront();
      await step(a, ours);
      await proto.bringToFront();
      await step(b, proto);
      const [pa, pb] = [
        PNG.sync.read(await a.screenshot({ animations: 'disabled' })),
        PNG.sync.read(await b.screenshot({ animations: 'disabled' })),
      ];
      if (EVIDENCE) {
        mkdirSync(EVIDENCE, { recursive: true });
        writeFileSync(join(EVIDENCE, `flyout-${id}-${theme}-${info.project.name}.png`), PNG.sync.write(pa));
      }
      if (pa.width !== pb.width || pa.height !== pb.height) {
        failures.push(`${id}: size ${pa.width}×${pa.height} vs prototype ${pb.width}×${pb.height}`);
        mkdirSync(DIFF_DIR, { recursive: true });
        const base = join(DIFF_DIR, `${info.project.name}-${theme}-${id}`);
        writeFileSync(`${base}-ours.png`, PNG.sync.write(pa));
        writeFileSync(`${base}-proto.png`, PNG.sync.write(pb));
        continue;
      }
      const diff = new PNG({ width: pa.width, height: pa.height });
      const n = pixelmatch(pa.data, pb.data, diff.data, pa.width, pa.height, { threshold: 0.1 });
      if (n > 0) {
        mkdirSync(DIFF_DIR, { recursive: true });
        const base = join(DIFF_DIR, `${info.project.name}-${theme}-${id}`);
        writeFileSync(`${base}-ours.png`, PNG.sync.write(pa));
        writeFileSync(`${base}-proto.png`, PNG.sync.write(pb));
        writeFileSync(`${base}-diff.png`, PNG.sync.write(diff));
        failures.push(`${id}: ${n} pixels differ (${base}-diff.png)`);
      }
    }
    await ctx.close();
    expect(failures, failures.join('\n')).toEqual([]);
  });
}
