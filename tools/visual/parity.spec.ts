/**
 * P2.5 parity: every gallery case must render the same pixels as the prototype's component with the same
 * props, in both themes and both engines. Diffs are written to test-results/visual/parity-diffs.
 */
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

const DIFF_DIR = join(import.meta.dirname, '../../test-results/visual/parity-diffs');
const EVIDENCE = process.env.DSA_EVIDENCE_DIR;

async function ready(page: Page, theme: string) {
  // Static frames: the prototype animates the clock's hundredths unless motion is reduced.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`/?theme=${theme}`);
  await page.locator('[data-case]').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

for (const theme of ['light', 'dark'] as const) {
  test(`components match the prototype (${theme})`, async ({ page }, info) => {
    // Every case is checked in this one test (~30 cases × 2 screenshots), so allow more than the default 30 s.
    test.setTimeout(120_000);
    await ready(page, theme);
    if (EVIDENCE) {
      mkdirSync(EVIDENCE, { recursive: true });
      await page.screenshot({
        path: join(EVIDENCE, `gallery-${theme}-${info.project.name}.png`),
        fullPage: true,
      });
    }
    const ids = await page
      .locator('[data-case]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-case')!));
    const failures: string[] = [];
    for (const id of ids) {
      const section = page.locator(`[data-case="${id}"]`);
      const ours = section.locator('[data-impl="ours"]');
      const proto = section.locator('[data-impl="proto"]');
      if ((await section.getAttribute('data-open')) === 'true') {
        // Open with the keyboard so neither popup sees an outside mouse-down; then drop focus so no ring shows.
        await ours.locator('[aria-haspopup]').press('Enter');
        await proto.locator('[aria-haspopup]').press('Enter');
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      }
      await page.mouse.move(0, 0);
      await page.waitForTimeout(250); // popup entry animations (140 ms)
      // scrollIntoView({ block: 'center' }) can round half a pixel differently once the page has scrolled
      // between the two opens. Require the offsets to agree within 1 px, then align them for the pixel check.
      const scrollGap = await section.evaluate((el) => {
        const lists = (impl: string) => [
          ...el.querySelectorAll<HTMLElement>(`[data-impl="${impl}"] [role="listbox"]`),
        ];
        const [o, p] = [lists('ours'), lists('proto')];
        let worst = 0;
        o.forEach((l, i) => {
          const ref = p[i];
          if (!ref) return;
          worst = Math.max(worst, Math.abs(l.scrollTop - ref.scrollTop));
          l.scrollTop = ref.scrollTop;
        });
        return worst;
      });
      if (scrollGap > 1) failures.push(`${id}: popup scroll differs by ${scrollGap}px`);
      const a = PNG.sync.read(await ours.screenshot({ animations: 'disabled' }));
      const b = PNG.sync.read(await proto.screenshot({ animations: 'disabled' }));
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
    expect(failures, failures.join('\n')).toEqual([]);
    expect(ids.length).toBeGreaterThan(10);
  });
}
