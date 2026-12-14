import { describe, expect, it } from 'vitest';
import { createFakePlatform } from './platform';

describe('createFakePlatform', () => {
  it('records calls and can simulate a browser failure (EC-1)', async () => {
    const p = createFakePlatform();
    expect(await p.openUrl('https://codeforces.com/problemset/problem/515/C')).toEqual({
      ok: true,
      value: undefined,
    });
    p.failOpenUrl = true;
    const r = await p.openUrl('https://x');
    expect(r.ok).toBe(false);
    expect(p.calls.map((c) => c.method)).toEqual(['openUrl', 'openUrl']);
  });

  it('autostart is off by default (G-6)', async () => {
    const p = createFakePlatform();
    expect(await p.autostart.isEnabled()).toEqual({ ok: true, value: false });
    await p.autostart.setEnabled(true);
    expect(await p.autostart.isEnabled()).toEqual({ ok: true, value: true });
  });

  it('delivers power events until unsubscribed', () => {
    const p = createFakePlatform();
    const seen: string[] = [];
    const off = p.onPower((e) => seen.push(e));
    p.emitPower('suspend');
    off();
    p.emitPower('resume');
    expect(seen).toEqual(['suspend']);
  });
});
