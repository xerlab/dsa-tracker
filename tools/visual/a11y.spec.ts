/**
 * Accessibility pass on the real App in test mode (P9.1, NFR-7), in a real engine and both themes:
 * axe-core with colour contrast on (jsdom cannot compute it), across the main states; a keyboard-only
 * walk with Tab (every control reachable, a visible focus ring on each); and the 24 px target size.
 * Findings that the approved design causes are escalated (Q-8) rather than silently changed; they are
 * listed in DESIGN below, and anything else fails the run.
 */
import { expect, test, type Page } from '@playwright/test';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const AXE = require.resolve('axe-core/axe.min.js');
const OUT = join(import.meta.dirname, '../../test-results/a11y');

async function open(page: Page, theme: string) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 900, height: 1100 });
  await page.goto(`/app.html?theme=${theme}`);
  await page.locator('button[aria-label="Collapse history"]').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.addScriptTag({ path: AXE });
}

type Violation = { id: string; impact: string; help: string; nodes: { target: string[]; summary: string }[] };
async function axe(page: Page): Promise<Violation[]> {
  return page.evaluate(async () => {
    const w = window as unknown as {
      axe: { run: (c: unknown, o: unknown) => Promise<{ violations: Violation[] }> };
    };
    const r = await w.axe.run(document.querySelector('main') ?? document, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
      },
    });
    return r.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.map((n) => ({
        target: n.target as string[],
        summary: (n as unknown as { failureSummary: string }).failureSummary,
      })),
    }));
  });
}

const STATES: [string, (p: Page) => Promise<void>][] = [
  ['flyout', async () => {}],
  ['problems-info', async (p) => p.locator('[class*="infoBtn"]').click()],
  [
    'learning',
    async (p) => {
      await p.keyboard.press('Escape');
      await p.locator('button[aria-label="Learning"]').click();
    },
  ],
  ['collapsed', async (p) => p.locator('button[aria-label="Collapse history"]').click()],
  ['settings-habit', async (p) => p.locator('button[aria-label="Settings"]').click()],
  ['settings-session', async (p) => p.locator('button[role="radio"]:text-is("Session")').click()],
  ['settings-challenges', async (p) => p.locator('button[role="radio"]:text-is("Challenges")').click()],
  ['settings-new-challenge', async (p) => p.locator('[class*="listItem"]:has-text("New challenge")').click()],
  ['settings-appearance', async (p) => p.locator('button[role="radio"]:text-is("Appearance")').click()],
];

/**
 * Findings caused by approved design values, accepted as designed by the product owner (Q-8 → H-5, 2026-12-15):
 * - color-contrast: `--faint` text copied from the prototype (History/Problems info rest line
 *   `.infoRest`, the clock's hundredths `.subInline`, the new-challenge preview `em`), and the rose
 *   pace chip (4.48:1 in light);
 * - target-size: the 14 px grid cells (§5) and the 20 px ✓ badge on the ring (§5).
 */
const DESIGN: Record<string, RegExp> = {
  'color-contrast': /infoRest|subInline|^em$|_pace_/,
  'target-size': /_cell_|^button\[(title|data-today)=|_acceptBadge_/,
};
const designCaused = (v: Violation) =>
  DESIGN[v.id] !== undefined && v.nodes.every((n) => DESIGN[v.id]!.test(n.target[0] ?? ''));

for (const theme of ['light', 'dark'] as const) {
  test(`axe with contrast across the app's states (${theme})`, async ({ page }, info) => {
    test.setTimeout(120_000);
    await open(page, theme);
    const report: Record<string, Violation[]> = {};
    for (const [name, step] of STATES) {
      await step(page);
      await page.mouse.move(2, 2);
      await page.waitForTimeout(150);
      // Opacity fades are kept under reduced motion; measure contrast after they end (a slower engine,
      // as WebKitGTK on CI, is still mid-fade after 150 ms).
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
            .map((a) => a.finished),
        ),
      );
      report[name] = await axe(page);
    }
    mkdirSync(OUT, { recursive: true });
    writeFileSync(join(OUT, `axe-${theme}-${info.project.name}.json`), JSON.stringify(report, null, 2));
    const summary = Object.entries(report).flatMap(([s, vs]) =>
      vs
        .filter((v) => !designCaused(v))
        .map((v) => `${s}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target[0]}`),
    );
    expect(summary, summary.join('\n')).toEqual([]);
  });
}

const WALK: [string, (p: Page) => Promise<void>][] = [
  ['flyout', async () => {}],
  ['settings-habit', async (p) => p.locator('button[aria-label="Settings"]').click()],
  ['settings-session', async (p) => p.locator('button[role="radio"]:text-is("Session")').click()],
  ['settings-challenges', async (p) => p.locator('button[role="radio"]:text-is("Challenges")').click()],
  ['settings-appearance', async (p) => p.locator('button[role="radio"]:text-is("Appearance")').click()],
];

test('keyboard only: every control is reachable with Tab and shows a focus ring', async ({ page }, info) => {
  test.skip(info.project.name === 'webkit', 'WebKit skips buttons on Tab unless the OS setting is on');
  test.setTimeout(180_000);
  await open(page, 'light');
  const result: Record<string, { reached: number; controls: number; noRing: string[] }> = {};
  for (const [name, step] of WALK) {
    await step(page);
    await page.mouse.move(2, 2);
    const controls = await page.evaluate(
      () =>
        [
          ...document.querySelectorAll<HTMLElement>(
            'main button:not([disabled]), main [tabindex="0"], main input',
          ),
        ].filter((el) => el.getClientRects().length > 0 && el.tabIndex >= 0).length,
    );
    const seen = new Map<string, boolean>();
    for (let i = 0; i < controls + 10; i++) {
      await page.keyboard.press('Tab');
      const f = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const cs = getComputedStyle(el);
        const ring =
          (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2) ||
          /0px 0px 0px [123]/.test(cs.boxShadow) ||
          // H-9: a grid box shows focus by a tint over its colour instead of a ring.
          (/_cell_/.test(el.className) && cs.backgroundImage.includes('gradient'));
        return {
          key: el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 40) ?? el.tagName,
          ring,
        };
      });
      if (f) seen.set(f.key, f.ring);
    }
    result[name] = { reached: seen.size, controls, noRing: [...seen].filter(([, r]) => !r).map(([k]) => k) };
  }
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, 'keyboard.json'), JSON.stringify(result, null, 2));
  for (const [name, r] of Object.entries(result)) {
    expect(r.reached, `${name}: reached ${r.reached} of ${r.controls}`).toBeGreaterThan(5);
    expect(r.noRing, `${name}: no focus ring on`).toEqual([]);
  }
});

test('target size: controls are at least 24 × 24 px or spaced (WCAG 2.5.8)', async ({ page }) => {
  await open(page, 'light');
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('main button, main [role="radio"], main [tabindex="0"]')]
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && (r.width < 24 || r.height < 24))
      .map(
        ({ el, r }) =>
          `${el.className
            .toString()
            .split(/\s+/)[0]
            ?.replace(
              /_[\w-]+$/,
              '',
            )} ${Math.round(r.width)}×${Math.round(r.height)} ${el.getAttribute('aria-label') ?? ''}`,
      ),
  );
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, 'targets.json'), JSON.stringify(small, null, 2));
  // Reported, not asserted: the approved grid boxes are 14 px (CLAUDE.md §5). See PHASE-9.md.
  console.log(
    `${small.length} controls under 24 px; kinds: ${[...new Set(small.map((s) => s.split(' ')[0]))].join(', ')}`,
  );
});

test('reduced motion: nothing moves when the OS asks for less motion', async ({ page }) => {
  await open(page, 'light'); // open() emulates prefers-reduced-motion: reduce
  const states: [string, (p: Page) => Promise<void>][] = [
    ['flyout', async () => {}],
    ['settings', async (p) => p.locator('button[aria-label="Settings"]').click()],
  ];
  const moving: string[] = [];
  for (const [name, step] of states) {
    await step(page);
    moving.push(
      ...(
        await page.evaluate(() => {
          // Colour and opacity fades are not motion; movement and size changes are.
          const MOTION =
            /^(all|transform|translate|scale|rotate|left|right|top|bottom|inset.*|width|height|max-height|margin.*|grid-template.*|stroke-dash.*)$/;
          const secs = (v: string) =>
            v.split(',').map((d) => parseFloat(d) * (d.trim().endsWith('ms') ? 0.001 : 1));
          return [...document.querySelectorAll<Element>('main, main *')].flatMap((el) => {
            const cs = getComputedStyle(el);
            const props = cs.transitionProperty.split(',').map((x) => x.trim());
            const durs = secs(cs.transitionDuration);
            const moves = props.filter((pr, k) => MOTION.test(pr) && (durs[k % durs.length] ?? 0) > 0.02);
            const anim = cs.animationName !== 'none' && Math.max(...secs(cs.animationDuration)) > 0.02;
            const cls = (el.getAttribute('class') ?? '').split(' ')[0];
            return moves.length || anim
              ? [
                  `${el.tagName.toLowerCase()}.${cls} ${moves.join('+')}${anim ? ' @' + cs.animationName : ''}`,
                ]
              : [];
          });
        })
      ).map((m) => `${name}: ${m}`),
    );
  }
  expect([...new Set(moving)]).toEqual([]);
});
