/**
 * Whole-flyout parity (P6.7, testing-strategy.md §2): the production App in test mode (gallery/app.html,
 * the prototype's fixture replayed as real events) against the prototype's own Explore page, for the
 * reference shots 01 (expanded, default), 02 (collapsed), 03 (watch-first circle hover) and 04 (all
 * three lesson videos marked watched: Ready with the countdown target), and Settings 50–59 (P7.6: tabs, the
 * time picker, challenges, the topic Select, Appearance and the form pre-filled from the Problems block).
 * Same theme, same click path, same pixels.
 * Both sides use the consistent fixture of gallery/fixtureHistory.ts.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { PROTOTYPE_PO_CHANGES } from './poChanges';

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

type Step = (root: Locator, page: Page) => Promise<void>;
const park: Step = async (_r, pg) => pg.mouse.move(2, 2);
const wait =
  (ms: number): Step =>
  async (_r, pg) =>
    pg.waitForTimeout(ms);

/**
 * Known, documented differences, ignored only inside their box (flyout px: x, y, width, height).
 * 57: the Topic Select lists the sheet's 20 topics where the prototype hard-codes 15 (PHASE-7.md,
 * deviation 2), so WebKit's always-visible scrollbar thumb in that list is shorter. Rows and text match.
 */
const ALLOW: Record<string, { engine: string; box: [number, number, number, number] }> = {
  '57-settings-select-dropdown-open': { engine: 'webkit', box: [432, 322, 8, 190] },
};

/** Click paths of tools/capture-screenshots.py; each sequence starts on a freshly loaded page. */
const SEQUENCES: [string, Step[]][][] = [
  [
    ['01-tray-expanded-default', [park]],
    [
      '02-tray-collapsed-ready-watch-first',
      [(r) => r.locator('button[aria-label="Collapse history"]').click(), park, wait(500)],
    ],
    [
      '03-watch-first-circle-hover',
      [(r) => r.locator('button[aria-label^="Mark “"]').first().hover(), wait(400)],
    ],
    [
      '04-ready-countdown-target',
      [
        async (r, pg) => {
          for (let i = 0; i < 3; i++) {
            await r.locator('button[aria-label^="Mark “"]').first().click();
            await pg.waitForTimeout(500);
          }
        },
        park,
        wait(250),
      ],
    ],
  ],
  [
    ['50-settings-daily-habit', [(r) => r.locator('button[aria-label="Settings"]').click(), park, wait(400)]],
    [
      '51-settings-time-picker-open',
      [(r) => r.locator('button[aria-label^="Start time"]').click(), park, wait(400)],
    ],
    [
      '52-settings-session',
      [
        (_r, pg) => pg.keyboard.press('Escape'),
        (r) => r.locator('button[role="radio"]:text-is("Session")').click(),
        park,
        wait(250),
      ],
    ],
    [
      '53-settings-session-adjust-by-difficulty',
      [
        (r) => r.locator('button[role="switch"][aria-label="Adjust the length by difficulty"]').click(),
        park,
        wait(250),
      ],
    ],
    [
      '54-settings-challenge-detail',
      [
        (r) => r.locator('button[role="switch"][aria-label="Adjust the length by difficulty"]').click(),
        (r) => r.locator('button[role="radio"]:text-is("Challenges")').click(),
        park,
        wait(250),
      ],
    ],
    [
      '55-settings-challenge-detail-level',
      [(r) => r.locator('[class*="listItem"]').nth(1).click(), park, wait(250)],
    ],
    [
      '56-settings-new-challenge',
      [(r) => r.locator('[class*="listItem"]:has-text("New challenge")').click(), park, wait(250)],
    ],
    [
      '57-settings-select-dropdown-open',
      [(r) => r.locator('button[aria-haspopup="listbox"][aria-label^="Topic"]').click(), wait(300)],
    ],
    [
      '58-settings-appearance',
      [
        (_r, pg) => pg.keyboard.press('Escape'),
        (_r, pg) => pg.mouse.click(2, 2),
        (r) => r.locator('button[role="radio"]:text-is("Appearance")').click(),
        park,
        wait(250),
      ],
    ],
  ],
  [
    [
      '59-settings-new-challenge-prefilled-from-problems',
      [
        (r) => r.locator('button[class*="topic"]:has-text("DP")').first().click(),
        (r) => r.locator('[class*="challengeBtn"]').click(),
        park,
        wait(400),
      ],
    ],
  ],
];

for (const theme of ['light', 'dark'] as const) {
  test(`the app's flyout matches the prototype's (${theme})`, async ({ browser }, info) => {
    test.setTimeout(240_000);
    const ctx = await browser.newContext({ deviceScaleFactor: 1 });
    const failures: string[] = [];
    for (const sequence of SEQUENCES) {
      const ours = await ctx.newPage();
      const proto = await ctx.newPage();
      const a = await open(ours, `/app.html?theme=${theme}`, 'main.app > [class*="flyout"]');
      // Rows added by product-owner answers after the reference screenshots were taken. They are
      // covered by SettingsView.test.tsx; here they are hidden so the approved rest still compares.
      // Q-5 (2026-12-15): "Open DSA Tracker when I sign in" under Daily habit. H-18: the "Your data"
      // group (backup, restore, CSV) under Appearance. H-17: the "Codeforces" group under Session.
      // H-19: the Revision item of the Problems block's switch. H-21: History's year list and Today.
      await ours.addStyleTag({
        content:
          '[data-added="q5-sign-in"], [data-added="h18-your-data"], [data-added="h17-codeforces"], [data-added="h19-revision"], [data-added="h21-years"], [data-added="h21-today"], [data-added="h22-open"], [data-added="h25-solve"] { display: none !important; }',
      });
      const b = await open(
        proto,
        `/explore.html?theme=${theme}`,
        '#live [class*="trayCol"] > [class*="flyout"]',
      );
      // H-3 (Q-6, 2026-12-15) removed the design's "Start the session timer by itself" row from the app,
      // so "Remind me" is the last row there (no divider): hide the row here and drop that divider too.
      const autoStart = 'button[aria-label="Start the session timer at the habit time"]';
      await proto.addStyleTag({ content: PROTOTYPE_PO_CHANGES });
      await proto.addStyleTag({
        content: [
          `[class*="settingRow"]:has(${autoStart}) { display: none !important; }`,
          `[class*="settingRow"]:has(+ [class*="settingRow"] ${autoStart}) { border-bottom: none !important; }`,
        ].join('\n'),
      });
      for (const [id, steps] of sequence) {
        for (const [root, page] of [
          [a, ours],
          [b, proto],
        ] as const) {
          await page.bringToFront();
          for (const step of steps) await step(root, page);
        }
        const [pa, pb] = [
          PNG.sync.read(await a.screenshot({ animations: 'disabled' })),
          PNG.sync.read(await b.screenshot({ animations: 'disabled' })),
        ];
        if (EVIDENCE) {
          mkdirSync(EVIDENCE, { recursive: true });
          writeFileSync(join(EVIDENCE, `flyout-${id}-${theme}-${info.project.name}.png`), PNG.sync.write(pa));
        }
        const base = join(DIFF_DIR, `${info.project.name}-${theme}-${id}`);
        if (pa.width !== pb.width || pa.height !== pb.height) {
          failures.push(`${id}: size ${pa.width}×${pa.height} vs prototype ${pb.width}×${pb.height}`);
          mkdirSync(DIFF_DIR, { recursive: true });
          writeFileSync(`${base}-ours.png`, PNG.sync.write(pa));
          writeFileSync(`${base}-proto.png`, PNG.sync.write(pb));
          continue;
        }
        const diff = new PNG({ width: pa.width, height: pa.height });
        const allow = ALLOW[id]?.engine === info.project.name ? ALLOW[id].box : null;
        if (allow) {
          const [x0, y0, w, h] = allow;
          for (let y = y0; y < Math.min(y0 + h, pa.height); y++)
            for (let x = x0; x < Math.min(x0 + w, pa.width); x++) {
              const i = (y * pa.width + x) * 4;
              for (let c = 0; c < 4; c++) pa.data[i + c] = pb.data[i + c]!;
            }
        }
        const n = pixelmatch(pa.data, pb.data, diff.data, pa.width, pa.height, { threshold: 0.1 });
        if (n > 0) {
          mkdirSync(DIFF_DIR, { recursive: true });
          writeFileSync(`${base}-ours.png`, PNG.sync.write(pa));
          writeFileSync(`${base}-proto.png`, PNG.sync.write(pb));
          writeFileSync(`${base}-diff.png`, PNG.sync.write(diff));
          failures.push(`${id}: ${n} pixels differ (${base}-diff.png)`);
        }
      }
      await ours.close();
      await proto.close();
    }
    await ctx.close();
    expect(failures, failures.join('\n')).toEqual([]);
  });
}
