/**
 * NFR-12: UI copy lives in the catalogs (`ui/src/strings.ts`, `design-system/src/strings.ts`), not in
 * components. This scans the sources for copy written in place: JSX text, static label-like
 * attributes, capitalised phrases in quotes, and sentence-like template literals.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { M as DM, S as DS } from '../../packages/design-system/src/strings';
import { M, S } from '../../packages/ui/src/strings';

const ROOTS = [
  join(__dirname, '../../packages/ui/src'),
  join(__dirname, '../../packages/design-system/src'),
  join(__dirname, '../../apps/desktop/src'),
];

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return sources(p);
    return /\.(ts|tsx)$/.test(n) && !/\.test\.|strings\.ts$|\.d\.ts$/.test(n) ? [p] : [];
  });
}

const RULES: [string, RegExp][] = [
  ['JSX text', /(?<![=-])>\s*([A-Za-z][^<>{}`;=()?]*[A-Za-z.])\s*<(?=[/a-zA-Z{])/g],
  ['attribute', /\b(?:aria-label|title|label|placeholder|alt|hint|tip)="([^"]*[A-Za-z][^"]*)"/g],
  ['quoted phrase', /(?<![\w\\])'([A-Z][a-z’]+ [^'\\\n]+)'/g],
];
/** A template literal with words outside its `${…}` parts (a value join like `${a} · ${b}` is fine). */
const TEMPLATE = /`([^`]*)`/g;
const CSS = /\b(center|contain|no-repeat|px|var|calc|rgba?)\b/;
const CODE = /rotate\(|url\(|\[data-|\bds-[a-z]/;
const PROSE = /(^|\s)[A-Za-z’']{2,}(\s|$|[:.,])/;
const words = (body: string) => body.replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, '');

/** JSX text next to a tag or a value, across lines: `>text<`, `}text{`, `>text{`, `}text<`. */
const JSX_RUN = /(?<![=-])[>}]([^<>{}`;=()?|&[\]"'/*+$]*[A-Za-z]{2,}[^<>{}`;=()?|&[\]"'/*+$]*)(?=[<{])/g;
const CODE_RUN = /^(?:export|interface|type|function|const|let|else|return|as|extends|default)\b|^[,:]|:\s*$/;

function jsxRuns(file: string, text: string): string[] {
  if (!file.endsWith('.tsx')) return [];
  const src = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/\/\/[^\n]*/g, '');
  return [...src.matchAll(JSX_RUN)]
    .map((m) => ({ t: (m[1] ?? '').trim(), line: src.slice(0, m.index).split('\n').length }))
    .filter(({ t }) => t && !CODE_RUN.test(t))
    .map(({ t, line }) => `:${line} JSX text: ${t}`);
}

describe('strings are externalised (NFR-12)', () => {
  it('no component writes copy in place', () => {
    const found: string[] = [];
    const files = ROOTS.flatMap(sources);
    expect(files.length).toBeGreaterThan(25);
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      const rel = relative(join(__dirname, '../..'), f);
      found.push(...jsxRuns(f, text).map((r) => rel + r));
      text.split('\n').forEach((line, i) => {
        const t = line.trim();
        if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*') || t.startsWith('import ')) return;
        const at = `${relative(join(__dirname, '../..'), f)}:${i + 1}`;
        for (const [kind, re] of RULES)
          for (const m of line.matchAll(re)) found.push(`${at} ${kind}: ${m[1]}`);
        for (const m of line.matchAll(TEMPLATE)) {
          const w = words(m[1] ?? '');
          if (PROSE.test(w) && !CSS.test(w) && !CODE.test(w)) found.push(`${at} template: ${m[1]}`);
        }
      });
    }
    expect(found).toEqual([]);
  });

  it('every catalog entry is a non-empty string and every message renders', () => {
    for (const v of [...Object.values(S), ...Object.values(DS)])
      expect(typeof v === 'string' && v.length > 0).toBe(true);
    expect(M.toGo(2)).toBe('2 to go for today’s target');
    expect(M.dayTip('Mon 7 Dec', 3, 1, 0, '1 h 5 min')).toBe(
      'Mon 7 Dec · 3 accepted (1 with help) · 1 h 5 min',
    );
    expect(DM.sheetLevel('C1', 4)).toBe('Sheet level C1 · author’s difficulty 4/10');
    expect(DM.practiceSession('23 min', false)).toBe('Practice session: 23 min (paused)');
  });
});
