import { catalogFile } from '@dsa/catalog';
import { describe, expect, it } from 'vitest';
import { loadCatalog } from '../catalog/load';
import { CSV_COLUMNS, progressCsv } from './exportCsv';
import { ManualClock, MemoryDomainStore } from './store';
import { Tracker } from './tracker';

const catalog = loadCatalog(catalogFile);
const MIN = 60_000;
const label = (id: string) => `T:${id}`;

/** Splits the CSV, honouring quoted fields. */
function parse(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let f = '';
  let q = false;
  const s = csv.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (q) {
      if (c === '"' && s[i + 1] === '"') {
        f += '"';
        i++;
      } else if (c === '"') q = false;
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') {
      row.push(f);
      f = '';
    } else if (c === '\r' && s[i + 1] === '\n') {
      row.push(f);
      rows.push(row);
      row = [];
      f = '';
      i++;
    } else f += c;
  }
  return rows;
}

describe('progress CSV (H-18)', () => {
  it('has one row per sheet row, in sheet order, with each problem history', async () => {
    const store = new MemoryDomainStore(new ManualClock('2026-12-07T10:00:00.000+02:00'));
    const t = await Tracker.open(store, catalog);
    const [a, b] = t.plan('2026-12-07').map((x) => x.problemId);
    await t.toggle(a!);
    store.clock.advance(25 * MIN);
    await t.accept(a!);
    await t.toggle(b!);
    store.clock.advance(7 * MIN);
    await t.toggle(b!); // paused: time, not accepted
    const csv = progressCsv(catalog, t.ledger, label, store.clock.now());
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const rows = parse(csv);
    expect(rows[0]).toEqual([...CSV_COLUMNS]);
    expect(rows).toHaveLength(catalog.placements.length + 1);
    const byCode = (id: string) => rows.find((r) => r[2] === catalog.problem(id).code)!;
    const ra = byCode(a!);
    expect(ra.slice(6, 10)).toEqual(['Accepted', '2026-12-07', '1', '25']);
    expect(ra[5]).toBe(`T:${catalog.problem(a!).family}`);
    expect(byCode(b!).slice(6, 10)).toEqual(['Deferred', '', '1', '7']);
    const untouched = rows[rows.length - 1]!;
    expect(untouched.slice(6, 10)).toEqual(['Not started', '', '0', '0']);
    const first = catalog.placements[0]!;
    expect(rows[1]!.slice(0, 4)).toEqual([
      first.level,
      String(first.seq),
      catalog.problem(first.problemId).code,
      first.name,
    ]);
  });

  it('quotes fields with commas or quotes', () => {
    const store = new MemoryDomainStore(new ManualClock());
    const ledger = { byProblem: new Map(), attempts: new Map() };
    const csv = progressCsv(catalog, ledger, () => 'Graphs, "hard"', store.clock.now());
    expect(csv.split('\r\n')[1]).toContain('"Graphs, ""hard"""');
    expect(parse(csv)[1]![5]).toBe('Graphs, "hard"');
  });
});
