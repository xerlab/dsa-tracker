/**
 * Checks the generated catalog against the independently written expected facts
 * (packages/catalog/expected-facts.json, from data-model.md §1.1). A failing check names the
 * bucket and the sheet rows ("A:11" = tab A, row 11) behind it.
 */
import { describe, expect, it } from 'vitest';
import facts from '../expected-facts.json';
import { catalogFile as c } from './index';
import type { RawPlacement } from './types';

const ref = (p: RawPlacement) => `${p.level}:${p.sourceRow}`;
const problemOf = new Map(c.problems.map((p) => [p.id, p]));
const prob = (p: RawPlacement) => {
  const x = problemOf.get(p.problemId);
  if (!x) throw new Error(`placement ${ref(p)} has no problem ${p.problemId}`);
  return x;
};

/** Group placements by a key; returns rows per bucket. */
function bucketRows(key: (p: RawPlacement) => string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const p of c.placements) {
    const k = key(p);
    out.set(k, [...(out.get(k) ?? []), ref(p)]);
  }
  return out;
}

/** A fact the sheet does not reproduce yet, with the escalation that owns it (none open since H-7). */
interface PendingDelta {
  fact: string;
  question: string;
  documented: number;
  observed: number;
  rows: string[];
}
const pending = new Map((facts.pendingDeltas as PendingDelta[]).map((d) => [d.fact, d]));

/** Expected value for a fact, honouring a pending escalation that documents the observed delta. */
function expectedOf(fact: string, documented: number): number {
  return pending.get(fact)?.observed ?? documented;
}

function checkBuckets(name: string, documented: Record<string, number>, rows: Map<string, string[]>) {
  const keys = new Set([...Object.keys(documented), ...rows.keys()]);
  const problems: string[] = [];
  for (const k of [...keys].sort()) {
    const want = expectedOf(`${name}.${k}`, documented[k] ?? 0);
    const got = rows.get(k) ?? [];
    if (got.length !== want) {
      const sample = got.slice(0, 40).join(', ') + (got.length > 40 ? ', …' : '');
      problems.push(
        `${name} bucket "${k}": expected ${want}, got ${got.length}. Rows: ${sample || '(none)'}`,
      );
    }
  }
  expect(problems, problems.join('\n')).toEqual([]);
}

describe('jts-7.0 matches the documented facts', () => {
  it('has the 11 tabs and the Topics tab row count', () => {
    expect(c.source.file).toBe(facts.source.file);
    expect(c.source.tabs).toEqual(facts.source.tabs);
    expect(c.source.topicsTabRows).toBe(facts.source.topicsTabRows);
  });

  it('has the documented rows per level and in total', () => {
    checkBuckets(
      'rowsPerLevel',
      facts.rowsPerLevel,
      bucketRows((p) => p.level),
    );
    expect(c.placements).toHaveLength(facts.totalRows);
    expect(c.levels.map((l) => [l.id, l.count])).toEqual(Object.entries(facts.rowsPerLevel));
  });

  it('keeps sheet order (level seq and global seq)', () => {
    c.placements.forEach((p, i) => expect(p.globalSeq, ref(p)).toBe(i));
    const seen = new Map<string, number>();
    for (const p of c.placements) {
      const next = seen.get(p.level) ?? 0;
      expect(p.seq, ref(p)).toBe(next);
      seen.set(p.level, next + 1);
    }
  });

  it('has 1,146 unique codes and 12 repeats', () => {
    expect(c.problems).toHaveLength(facts.uniqueCodes);
    const repeats = c.problems.filter((p) => p.placements.length > 1);
    const rows = repeats.map(
      (p) => `${p.id} @ ${p.placements.map((i) => ref(c.placements[i]!)).join(' & ')}`,
    );
    expect(repeats.length, rows.join('\n')).toBe(facts.repeatedCodes);
  });

  it('has 226 rows with no name', () => {
    const rows = c.placements.filter((p) => !p.name).map(ref);
    expect(rows.length, `nameless rows: ${rows.join(', ')}`).toBe(facts.namelessRows);
  });

  it('keeps the text of a formula cell, never the formula (Topics C1:73 is a HYPERLINK)', () => {
    const leaked = c.placements.filter((p) => /^=|HYPERLINK\(/i.test(p.name ?? '')).map(ref);
    expect(leaked).toEqual([]);
    expect(c.placements.find((p) => p.code === 'SRM149-D1-500')?.name).toBe('MessageMess');
  });

  it('has 249 videos: 213 HYPERLINK formulas and 36 plain cell hyperlinks (H-7)', () => {
    const formula = c.placements.filter((p) => p.videoSource === 'formula').map(ref);
    const hyperlink = c.placements.filter((p) => p.videoSource === 'hyperlink').map(ref);
    expect(formula.length).toBe(facts.videoRowsBySource.formula);
    expect(hyperlink, 'videos from plain cell hyperlinks').toEqual(facts.hyperlinkVideoRows);
    expect(formula.length + hyperlink.length).toBe(expectedOf('videoRows', facts.videoRows));
  });

  it('matches 897 rows to the Topics tab and leaves 261 untagged with no difficulty', () => {
    const matched = c.placements.filter((p) => prob(p).topicsRow !== null);
    const untagged = c.placements.filter((p) => prob(p).family === 'untagged');
    expect(matched.length).toBe(facts.topicsMatchedRows);
    expect(untagged.length, untagged.map(ref).join(', ')).toBe(facts.untaggedRows);
    const withDifficulty = untagged.filter((p) => prob(p).difficulty !== null).map(ref);
    expect(withDifficulty, 'untagged rows that have a difficulty').toEqual([]);
  });

  it('has every judge bucket', () => {
    checkBuckets(
      'judges',
      facts.judges,
      bucketRows((p) => prob(p).judge),
    );
  });

  it('has every topic family bucket (first tag)', () => {
    checkBuckets(
      'families',
      facts.families,
      bucketRows((p) => prob(p).family),
    );
    expect(c.topics.map((t) => t.id).sort()).toEqual(Object.keys(facts.families).sort());
  });

  it('marks the 67 bright-green rows as easier, as the sheet legend says (H-7)', () => {
    expect(c.placements.filter((p) => p.kind === 'easier').length).toBe(facts.easierRows);
  });

  it('maps the three documented fills and nothing else', () => {
    expect(c.kindByFill).toEqual(facts.kindByFill);
    const wrong = c.placements
      .filter(
        (p) => p.kind !== ((p.fill && facts.kindByFill[p.fill as keyof typeof facts.kindByFill]) ?? null),
      )
      .map(ref);
    expect(wrong, 'rows whose kind does not follow their fill').toEqual([]);
  });

  it('has the FAQ pacing boundaries', () => {
    expect(c.pacing.steps).toEqual(facts.pacing);
  });

  it('gives Graph 84 distinct subtopics with DFS 38, Max-flow 26, BFS 19', () => {
    const counts = new Map<string, number>();
    for (const p of c.placements) {
      const x = prob(p);
      if (x.family !== 'graph') continue;
      for (const s of x.subtopics) counts.set(s, (counts.get(s) ?? 0) + 1);
    }
    expect(counts.size).toBe(facts.graphSubtopics.distinct);
    for (const [s, n] of Object.entries(facts.graphSubtopics.top)) expect(counts.get(s), s).toBe(n);
  });

  it('has the lesson groups at their source rows (G-3)', () => {
    expect(c.lessonGroups.length).toBeGreaterThanOrEqual(facts.lessonGroupsAtLeast);
    expect(c.lessonGroups).toHaveLength(facts.lessonVideos.groups);
    const rows = c.lessonGroups.flatMap((g) => g.videos.map((v) => `${g.level}:${v.sourceRow}`));
    expect(rows).toEqual(facts.lessonVideos.rows);
    for (const g of c.lessonGroups) {
      expect(
        g.videos.every((v) => /^watch/i.test(v.title)),
        g.id,
      ).toBe(true);
      if (g.beforeSeq !== null) {
        const next = c.placements.find((p) => p.level === g.level && p.seq === g.beforeSeq);
        expect(next?.lessonGroup, g.id).toBe(g.id);
      }
    }
  });
});

describe('subtopics and topics are never invented (FR-66)', () => {
  it('has no bracketed notes or NA placeholders among subtopics', () => {
    const bad = c.problems.flatMap((p) =>
      p.subtopics.filter((s) => /[[\]]/.test(s) || /^na\W*$/.test(s)).map((s) => `${p.id}: "${s}"`),
    );
    expect(bad).toEqual([]);
  });

  it('takes every subtopic from the raw tags of the same problem', () => {
    const bad = c.problems.flatMap((p) => {
      const raw = (p.tagsRaw ?? '').toLowerCase();
      return p.subtopics.filter((s) => !raw.includes(s)).map((s) => `${p.id}: "${s}"`);
    });
    expect(bad).toEqual([]);
  });

  it('only uses families that appear as first tags in the sheet', () => {
    const aliases: Record<string, string> = {
      impl: 'implementation',
      bf: 'brute force',
      adhock: 'adhoc',
      datastructures: 'data structures',
    };
    const bad = c.problems
      .filter((p) => p.tagsRaw !== null)
      .filter((p) => {
        const first = (p.tagsRaw ?? '').split(',')[0]!.trim().toLowerCase().split(' or ')[0]!.trim();
        return (aliases[first] ?? first) !== p.family;
      })
      .map((p) => `${p.id}: ${p.tagsRaw} -> ${p.family}`);
    expect(bad).toEqual([]);
    expect(c.problems.filter((p) => p.tagsRaw === null).every((p) => p.family === 'untagged')).toBe(true);
  });
});
