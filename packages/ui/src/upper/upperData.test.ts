import { catalogFile } from '@dsa/catalog';
import { buildLedger, loadCatalog, statusIndex, subtopicLabel } from '@dsa/core';
import { describe, expect, it } from 'vitest';
import {
  collectDays,
  dayTip,
  dayView,
  halfYear,
  historyReach,
  level,
  offsetForYear,
  parseDay,
  periodSummary,
  weekGrid,
  type DayCounts,
} from './historyData';
import {
  challengeTitle,
  learnTopics,
  LEVELS,
  problemRows,
  splitSubs,
  statOf,
  subState,
  subtopicsOf,
  topicList,
  UNTAGGED,
  type ProblemRow,
} from './problemsData';

const catalog = loadCatalog(catalogFile);
const empty = buildLedger([], []);
const rows = problemRows(catalog, statusIndex(catalog, empty), empty, null);
const label = (id: string) => catalog.topics.find((t) => t.id === id)?.label ?? id;

describe('Problems data (AC-35, AC-37, AC-39)', () => {
  it('has one row per sheet row, in sheet order, with the documented level totals', () => {
    expect(rows).toHaveLength(1158);
    expect(rows.map((r) => r.i)).toEqual([...rows.map((r) => r.i)].sort((a, b) => a - b));
    expect(LEVELS.map((l) => statOf(rows.filter((r) => r.level === l)).n)).toEqual([
      205, 177, 162, 167, 147, 144, 156,
    ]);
  });

  it('lists topics biggest first with Untagged last, and counts only from the catalog', () => {
    const list = topicList(rows);
    expect(list.at(-1)![0]).toBe(UNTAGGED);
    const tagged = list.slice(0, -1).map(([, s]) => s.n);
    expect(tagged).toEqual([...tagged].sort((a, b) => b - a));
    expect(list.reduce((a, [, s]) => a + s.n, 0)).toBe(1158);
    for (const [t, s] of list) expect(s.n).toBe(catalog.topics.find((x) => x.id === t)!.placementCount);
  });

  it('gives Graph 84 subtopics in sheet order, all as the sheet writes them (FR-66)', () => {
    const graph = subtopicsOf(rows.filter((r) => r.topic === 'graph'));
    expect(graph).toHaveLength(84);
    expect(graph.map((x) => x.first)).toEqual([...graph.map((x) => x.first)].sort((a, b) => a - b));
    for (const r of rows)
      for (const t of r.subs) {
        expect(t).not.toMatch(/[[\]]/);
        expect(t.trim().toLowerCase()).not.toBe('na');
        expect(subtopicLabel(t).toLowerCase()).toBe(t.replace(/_/g, ' '));
      }
  });

  it('Learning lists every topic with subtopics, biggest first, nothing started', () => {
    const lt = learnTopics(rows);
    expect(lt.map(([t]) => t)).not.toContain(UNTAGGED);
    expect(lt.find(([t]) => t === 'graph')![1]).toMatchObject({ done: 0, n: 84 });
    const ns = lt.map(([, s]) => s.n);
    expect(ns).toEqual([...ns].sort((a, b) => b - a));
  });

  it('splits main and smaller subtopics (FR-69a) and derives the three states (FR-69)', () => {
    const subs = [5, 4, 3, 2, 1, 1].map((n, i) => ({
      tag: `t${i}`,
      n,
      done: 0,
      first: i,
      level: 'A' as const,
    }));
    expect(splitSubs(subs).main.map((x) => x.tag)).toEqual(['t0', 't1', 't2', 't3', 't4', 't5']);
    const many = Array.from({ length: 10 }, (_, i) => ({
      tag: `t${i}`,
      n: i < 9 ? 3 : 1,
      done: 0,
      first: i,
      level: 'A' as const,
    }));
    expect(splitSubs(many).rest.map((x) => x.tag)).toEqual(['t9']);
    expect([subState({ done: 0, n: 3 }), subState({ done: 1, n: 3 }), subState({ done: 3, n: 3 })]).toEqual([
      'y',
      'l',
      'c',
    ]);
  });

  it('names challenge scopes as FR-57 says', () => {
    expect(challengeTitle({ kind: 'level', level: 'C1', topic: null }, label)).toBe('Finish level C1');
    expect(challengeTitle({ kind: 'topic', level: null, topic: 'graph' }, label)).toBe('Finish Graph');
    expect(challengeTitle({ kind: 'topicLevel', level: 'C1', topic: 'string processing' }, label)).toBe(
      'Strings in C1',
    );
  });

  it('counts statuses: done includes help; helped and deferred separately', () => {
    const mk = (status: ProblemRow['status']): ProblemRow => ({ ...rows[0]!, status });
    expect(statOf([mk('accepted'), mk('helped'), mk('deferred'), mk('todo')])).toEqual({
      done: 2,
      n: 4,
      helped: 1,
      deferred: 1,
    });
  });
});

describe('History data (FR-60…64, AC-40, AC-42)', () => {
  const none: DayCounts = { solved: 0, helped: 0, deferred: 0, minutes: 0, solvedMinutes: 0 };
  it('pages by half-year', () => {
    expect(halfYear('2026-12-07', 0).label).toBe('Jul – Dec 2026');
    expect(halfYear('2026-12-07', 1).label).toBe('Jan – Jun 2026');
    // H-21: back to the first active day's half-year, never less than one page; years newest first
    expect(historyReach('2026-12-07', null, 1)).toEqual({ maxOffset: 1, years: [2026] });
    expect(historyReach('2026-03-01', null, 1)).toEqual({ maxOffset: 1, years: [2026, 2025] });
    const r = historyReach('2026-12-07', '2024-09-02', 1);
    expect(r).toEqual({ maxOffset: 4, years: [2026, 2025, 2024] });
    expect(halfYear('2026-12-07', r.maxOffset).label).toBe('Jul – Dec 2024');
    expect(offsetForYear('2026-12-07', 2026, r.maxOffset)).toBe(0);
    expect(offsetForYear('2026-12-07', 2025, r.maxOffset)).toBe(2);
    expect(offsetForYear('2026-12-07', 2024, r.maxOffset)).toBe(4);
    expect(halfYear('2026-03-01', 1).label).toBe('Jul – Dec 2025');
  });

  it('lays weeks out as columns with Saturday first and labels each month once', () => {
    const days = collectDays(() => none, '2026-12-07', halfYear('2026-12-07', 0));
    const { weeks, monthLabels } = weekGrid(days);
    // 1 Jul 2026 is a Wednesday: four blanks (Sat, Sun, Mon, Tue) before it
    expect(weeks[0]!.slice(0, 4)).toEqual([null, null, null, null]);
    expect(weeks[0]![4]!.key).toBe('2026-07-01');
    for (const w of weeks) for (const d of w) if (d) expect((d.date.getDay() + 1) % 7).toBe(w.indexOf(d));
    expect(monthLabels.filter(Boolean)).toEqual(['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
    expect(days.filter((d) => d.future).map((d) => d.key)[0]).toBe('2026-12-08');
  });

  it('colours by the documented thresholds', () => {
    const d = (x: Partial<DayCounts>) =>
      dayView(() => ({ ...none, ...x }), '2026-12-07', parseDay('2026-12-01'));
    expect([0, 1, 2, 3, 9].map((n) => level(d({ solved: n }), 'solved'))).toEqual([0, 2, 3, 4, 4]);
    expect(level(d({ minutes: 5 }), 'solved')).toBe(1);
    expect(level(d({ helped: 1 }), 'solved')).toBe(2);
    expect([0, 30, 31, 60, 61, 120, 121].map((m) => level(d({ minutes: m }), 'time'))).toEqual([
      0, 1, 2, 2, 3, 3, 4,
    ]);
  });

  it('writes the day tooltip and the summary', () => {
    const src = (k: string): DayCounts =>
      k === '2026-12-02' ? { solved: 2, helped: 1, deferred: 1, minutes: 65, solvedMinutes: 50 } : none;
    const days = collectDays(src, '2026-12-07', halfYear('2026-12-07', 0));
    expect(dayTip(days.find((d) => d.key === '2026-12-02')!)).toBe(
      'Wed 2 Dec · 3 accepted (1 with help) · 1 deferred · 1 h 5 min',
    );
    expect(dayTip(days.find((d) => d.key === '2026-12-03')!)).toBe('Thu 3 Dec · no practice');
    expect(dayTip(days.find((d) => d.key === '2026-12-20')!)).toBe('Sun 20 Dec');
    expect(periodSummary(days)).toEqual({ solved: 3, minutes: 65, active: 1 });
  });
});
