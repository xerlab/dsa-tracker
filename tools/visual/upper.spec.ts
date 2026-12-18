/**
 * P6.7 upper-area parity: the production Problems + History blocks against the prototype's own panels,
 * from the same sample data, through the click paths tools/capture-screenshots.py uses for shots 30–38,
 * 40–43 and 45–48. Both pages run the same steps; each shot must match pixel for pixel.
 */
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { PROTOTYPE_PO_CHANGES } from './poChanges';

const DIFF_DIR = join(import.meta.dirname, '../../test-results/visual/upper-diffs');
const EVIDENCE = process.env.DSA_EVIDENCE_DIR;

type Step = (L: (s: string) => ReturnType<Page['locator']>, pg: Page) => Promise<void>;
const park: Step = async (_L, pg) => pg.mouse.move(2, 2);

/** [shot id, steps before it]. The steps continue from the previous shot, as in the capture script. */
const SCRIPT: [string, Step[]][] = [
  ['30-problems-levels-default', [park]],
  ['31-problems-level-tab-hover-stats', [(L) => L('button[role="radio"]:text-is("B")').first().hover()]],
  [
    '32-problems-topic-in-level-box-hover',
    [
      park,
      (L) => L('button[class*="topic"]:has-text("Graph")').first().click(),
      (L) => L('button[class*="cell"]').nth(3).hover(),
    ],
  ],
  ['33-problems-colour-info-popup', [park, (L) => L('[class*="infoBtn"]').click()]],
  [
    '34-problems-status-filter-active',
    [(L) => L('[class*="infoRow"]:has-text("Deferred")').click(), (_L, pg) => pg.mouse.click(2, 2)],
  ],
  [
    '35-problems-challenge-button-hover',
    [(L) => L('[class*="filterTag"]').click(), (L) => L('[class*="challengeBtn"]').hover()],
  ],
  ['36-problems-practicing-by-topic', [park, (L) => L('button[aria-label="By topic"]').click()]],
  ['37-problems-by-topic-level-hover', [(L) => L('[class*="levelPick"] button:text-is("C1")').hover()]],
  [
    '38-problems-by-topic-level-selected',
    [(L) => L('[class*="levelPick"] button:text-is("C1")').click(), park],
  ],
  ['45-learning-topic-subtopic-path', [(L) => L('button[aria-label="Learning"]').click(), park]],
  ['46-learning-all-subtopics-expanded', [(L) => L('[class*="pathMore"] button').click(), park]],
  ['47-learning-other-topic', [(L) => L('button[class*="topic"]:has-text("DP")').first().click(), park]],
  ['48-learning-subtopic-hover', [(L) => L('[class*="pathRow"]').first().hover()]],
  ['40-history-year-current', [(L) => L('button[aria-label="Practicing"]').click(), park]],
  ['41-history-day-hover', [(L) => L('button[aria-label^="Wed 2 Dec"]').hover()]],
  ['42-history-colour-by-time', [(L) => L('button[role="radio"]:text-is("Time")').click(), park]],
  [
    '43-history-earlier-half',
    [
      (L) => L('button[role="radio"]:text-is("Solved")').click(),
      (L) => L('button[aria-label="Earlier"]').click(),
      park,
    ],
  ],
];

async function open(page: Page, theme: string, impl: 'ours' | 'proto') {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 760, height: 1000 });
  await page.goto(`/upper.html?theme=${theme}&impl=${impl}`);
  await page.locator('[data-impl]').waitFor();
  await page.evaluate(() => document.fonts.ready);
  if (impl === 'proto') await page.addStyleTag({ content: PROTOTYPE_PO_CHANGES });
  // H-19: the Revision switch item, H-21: History's year list and Today button came after the reference
  // screenshots (UpperArea.test.tsx covers them).
  else
    await page.addStyleTag({
      content:
        '[data-added="h19-revision"], [data-added="h21-years"], [data-added="h21-today"], [data-added="h22-open"], [data-added="h25-solve"] { display: none !important; }',
    });
}

for (const theme of ['light', 'dark'] as const) {
  test(`upper area matches the prototype (${theme})`, async ({ browser }, info) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext({ deviceScaleFactor: 1 });
    const pages = { ours: await ctx.newPage(), proto: await ctx.newPage() };
    await open(pages.ours, theme, 'ours');
    await open(pages.proto, theme, 'proto');
    const failures: string[] = [];
    for (const [id, steps] of SCRIPT) {
      const shots: PNG[] = [];
      for (const impl of ['ours', 'proto'] as const) {
        const pg = pages[impl];
        await pg.bringToFront();
        const root = pg.locator('[data-impl]');
        const L = (s: string) => root.locator(s);
        for (const step of steps) await step(L, pg);
        await pg.waitForTimeout(250);
        const buf = await root.screenshot({ animations: 'disabled' });
        if (EVIDENCE && impl === 'ours') {
          mkdirSync(EVIDENCE, { recursive: true });
          writeFileSync(join(EVIDENCE, `${id}-${theme}-${info.project.name}.png`), buf);
        }
        shots.push(PNG.sync.read(buf));
      }
      const [a, b] = shots as [PNG, PNG];
      if (a.width !== b.width || a.height !== b.height) {
        failures.push(`${id}: size ${a.width}×${a.height} vs prototype ${b.width}×${b.height}`);
        continue;
      }
      const diff = new PNG({ width: a.width, height: a.height });
      const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.1 });
      if (n > 0) {
        mkdirSync(DIFF_DIR, { recursive: true });
        const base = join(DIFF_DIR, `${info.project.name}-${theme}-${id}`);
        writeFileSync(`${base}-ours.png`, PNG.sync.write(a));
        writeFileSync(`${base}-proto.png`, PNG.sync.write(b));
        writeFileSync(`${base}-diff.png`, PNG.sync.write(diff));
        failures.push(`${id}: ${n} pixels differ (${base}-diff.png)`);
      }
    }
    await ctx.close();
    expect(failures, failures.join('\n')).toEqual([]);
  });
}
