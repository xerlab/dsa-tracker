import type { CatalogFile, PacingStep } from '@dsa/catalog';
import type { Catalog, LessonGroup, Level, LevelId, Placement, Problem, Topic } from './model';

/** Build the read-only model from the generated catalog file. Throws if the file is inconsistent. */
export function loadCatalog(file: CatalogFile): Catalog {
  const placements: Placement[] = file.placements.map((p) => ({
    key: `${p.level}:${p.seq}`,
    level: p.level,
    seq: p.seq,
    globalSeq: p.globalSeq,
    sourceRow: p.sourceRow,
    problemId: p.problemId,
    name: p.name ?? p.code,
    hasSheetName: p.name !== null,
    url: p.url,
    kind: p.kind,
    videoUrl: p.videoUrl,
    videoSource: p.videoSource,
    resources: p.resources,
    lessonGroupId: p.lessonGroup,
  }));

  const problems = new Map<string, Problem>();
  for (const r of file.problems) {
    const own = r.placements.map((i) => {
      const pl = placements[i];
      if (!pl || pl.problemId !== r.id) throw new Error(`catalog: placement ${i} does not belong to ${r.id}`);
      return pl;
    });
    problems.set(r.id, {
      id: r.id,
      code: r.code,
      judge: r.judge,
      family: r.family,
      subtopics: r.subtopics,
      tagsRaw: r.tagsRaw,
      difficulty: r.difficulty,
      cfRating: r.judge === 'Codeforces' ? r.cfRating : null,
      placements: own,
    });
  }
  for (const pl of placements) {
    if (!problems.has(pl.problemId)) throw new Error(`catalog: ${pl.key} has no problem ${pl.problemId}`);
  }

  const levels: Level[] = file.levels.map((l) => ({
    id: l.id,
    seq: l.seq,
    placements: placements.filter((p) => p.level === l.id),
  }));
  const levelById = new Map(levels.map((l) => [l.id, l]));

  const topics: Topic[] = file.topics.map((t) => ({
    id: t.id,
    label: t.label,
    placementCount: t.placements,
  }));

  const lessonGroups: LessonGroup[] = file.lessonGroups.map((g) => ({
    id: g.id,
    level: g.level,
    beforeSeq: g.beforeSeq,
    videos: g.videos.map((v) => ({
      id: `${g.level}:r${v.sourceRow}c${v.sourceCol}`,
      title: v.title,
      url: v.url,
    })),
  }));
  const groupById = new Map(lessonGroups.map((g) => [g.id, g]));

  return {
    version: file.catalogVersion,
    levels,
    placements,
    problems,
    topics,
    lessonGroups,
    pacing: file.pacing.steps,
    level(id: LevelId) {
      const l = levelById.get(id);
      if (!l) throw new Error(`catalog: unknown level ${id}`);
      return l;
    },
    problem(id: string) {
      const p = problems.get(id);
      if (!p) throw new Error(`catalog: unknown problem ${id}`);
      return p;
    },
    placement(level: LevelId, seq: number) {
      return levelById.get(level)?.placements[seq];
    },
    lessonGroup(id: string) {
      return groupById.get(id);
    },
  };
}

/**
 * The sheet's pace for a difficulty (FAQ tab, FR-31). Null difficulty has no sheet pace:
 * the caller uses the default length (EC-9).
 */
export function sheetPaceMinutes(steps: readonly PacingStep[], difficulty: number | null): number | null {
  if (difficulty === null) return null;
  const step = steps.find((s) => s.maxLevel === null || difficulty <= s.maxLevel);
  return step ? step.minutes : null;
}

const ACRONYMS = new Set([
  'dfs', 'bfs', 'mst', 'dsu', 'scc', 'kmp', 'gcd', 'lcm', 'lcs', 'lis', 'stl', 'mcm', 'ccw', 'pip', 'dp', 'xor',
  'rmq', 'bst', 'lca', 'fft', 'cc', 'd&c', '1d', '2d', '3d', 'bf', 'bit', 'sat', 'mex', 'lps',
]); // prettier-ignore

/** FR-66 display tidy-up only: "_" → space, known acronyms upper-case, first letter capitalised. */
export function subtopicLabel(tag: string): string {
  const s = tag
    .replace(/_/g, ' ')
    .split(' ')
    .map((w) =>
      w
        .split('-')
        .map((p) => (ACRONYMS.has(p) ? p.toUpperCase() : p))
        .join('-'),
    )
    .join(' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
