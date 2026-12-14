/** Reduced motion (NFR-6): pulsing dots and popup entry animations stop when the OS asks for less motion. */
import { expect, test, type Page } from '@playwright/test';

async function animations(page: Page) {
  await page.goto('/?theme=light');
  await page.locator('[data-case]').first().waitFor();
  const sel = page.locator('[data-case="select-open"] [data-impl="ours"]');
  await sel.locator('[aria-haspopup]').press('Enter');
  return page.evaluate(() => {
    const name = (q: string) => {
      const el = document.querySelector(q);
      return el ? getComputedStyle(el).animationName : 'missing';
    };
    return {
      pulse: name('[data-case="dots"] [data-impl="ours"] [data-pulse="true"]'),
      menu: name('[data-case="select-open"] [data-impl="ours"] [role="listbox"]'),
    };
  });
}

test('motion runs normally', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const a = await animations(page);
  expect(a.pulse).not.toBe('none');
  expect(a.menu).not.toBe('none');
});

test('reduced motion stops the pulse and the popup animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await animations(page)).toEqual({ pulse: 'none', menu: 'none' });
});
