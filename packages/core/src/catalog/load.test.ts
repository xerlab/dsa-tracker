import { catalogFile, type CatalogFile } from '@dsa/catalog';
import { describe, expect, it } from 'vitest';
import { loadCatalog, sheetPaceMinutes, subtopicLabel } from './load';

const cat = loadCatalog(catalogFile);

describe('loadCatalog', () => {
  it('keeps the 1,158 placements in sheet order across 7 levels', () => {
    expect(cat.version).toBe('jts-7.0');
    expect(cat.placements).toHaveLength(1158);
    expect(cat.levels.map((l) => [l.id, l.placements.length])).toEqual([
      ['A', 205],
      ['B', 177],
      ['C1', 162],
      ['C2', 167],
      ['D1', 147],
      ['D2', 144],
      ['D3', 156],
    ]);
    expect(cat.placement('A', 0)?.problemId).toBe('CF677-D2-A');
    expect(cat.level('B').placements.every((p, i) => p.seq === i)).toBe(true);
  });

  it('gives each canonical code one problem with all its placements (G-8)', () => {
    expect(cat.problems.size).toBe(1146);
    const repeated = [...cat.problems.values()].filter((p) => p.placements.length > 1);
    expect(repeated).toHaveLength(12);
    for (const p of repeated) expect(p.placements.every((pl) => pl.problemId === p.id)).toBe(true);
  });

  it('shows the code when the sheet has no name (EC-11)', () => {
    const nameless = cat.placements.filter((p) => !p.hasSheetName);
    expect(nameless).toHaveLength(226);
    for (const p of nameless) expect(p.name).toBe(cat.problem(p.problemId).code);
  });

  it('puts untagged problems last with no difficulty (G-7, EC-10)', () => {
    expect(cat.topics.at(-1)).toEqual({ id: 'untagged', label: 'Untagged', placementCount: 261 });
    const untagged = [...cat.problems.values()].filter((p) => p.family === 'untagged');
    expect(untagged.every((p) => p.difficulty === null && p.subtopics.length === 0)).toBe(true);
  });

  it('rates Codeforces problems only (FR-6)', () => {
    const rated = [...cat.problems.values()].filter((p) => p.cfRating !== null);
    expect(rated.length).toBeGreaterThan(0);
    expect(rated.every((p) => p.judge === 'Codeforces')).toBe(true);
  });

  it('links lesson groups to the problem that follows them (G-3)', () => {
    expect(cat.lessonGroups).toHaveLength(35);
    const ids = cat.lessonGroups.flatMap((g) => g.videos.map((v) => v.id));
    expect(new Set(ids).size).toBe(63);
    const first = cat.lessonGroups[0]!;
    expect(cat.placement(first.level, first.beforeSeq!)?.lessonGroupId).toBe(first.id);
    expect(cat.lessonGroup(first.id)).toBe(first);
  });

  it('rejects an inconsistent catalog file', () => {
    const broken: CatalogFile = { ...catalogFile, problems: catalogFile.problems.slice(1) };
    expect(() => loadCatalog(broken)).toThrow(/has no problem/);
    expect(() => cat.problem('NOPE')).toThrow(/unknown problem/);
  });
});

describe('sheetPaceMinutes (FAQ pacing)', () => {
  it.each([
    [0.5, 20],
    [2.5, 20],
    [2.6, 30],
    [3.5, 30],
    [4.5, 40],
    [5, 60],
    [5.25, 60],
    [5.5, 75],
    [5.75, 75],
    [6, 90],
    [10, 90],
  ])('difficulty %s → %s min', (d, m) => expect(sheetPaceMinutes(cat.pacing, d)).toBe(m));

  it('has no sheet pace without a difficulty (EC-9)', () => {
    expect(sheetPaceMinutes(cat.pacing, null)).toBeNull();
  });
});

describe('subtopicLabel (FR-66 display tidy-up)', () => {
  it.each([
    ['dfs', 'DFS'],
    ['max-flow', 'Max-flow'],
    ['shortest_path', 'Shortest path'],
    ['dp on trees', 'DP on trees'],
    ['2d-bit', '2D-BIT'],
  ])('%s → %s', (tag, label) => expect(subtopicLabel(tag)).toBe(label));

  it('never changes the words, only case and underscores', () => {
    for (const p of cat.problems.values())
      for (const s of p.subtopics) expect(subtopicLabel(s).toLowerCase()).toBe(s.replace(/_/g, ' '));
  });
});
