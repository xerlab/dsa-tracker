/** Shape of `data/jts-7.0.json` as written by `scripts/import_sheet.py`. Raw, sheet-faithful values. */

export type LevelId = 'A' | 'B' | 'C1' | 'C2' | 'D1' | 'D2' | 'D3';
export type Kind = 'knowledge' | 'knowledge_hard' | 'easier';
export type Judge =
  | 'Codeforces'
  | 'UVa'
  | 'SPOJ'
  | 'TopCoder'
  | 'HackerRank'
  | 'CodeChef'
  | 'POJ'
  | 'LiveArchive'
  | 'AtCoder'
  | 'Other';

export interface RawPlacement {
  level: LevelId;
  /** Order within the level (0-based). */
  seq: number;
  /** 1-based worksheet row. */
  sourceRow: number;
  code: string;
  /** Null when the sheet has no name (226 rows); show the code instead. */
  name: string | null;
  url: string | null;
  /** Raw ARGB fill of the name cell. */
  fill: string | null;
  kind: Kind | null;
  videoUrl: string | null;
  /** Whether the video came from a HYPERLINK() formula or a plain cell hyperlink (Q-3). */
  videoSource: 'formula' | 'hyperlink' | null;
  resources: { label: string; url: string }[];
  lessonGroup: string | null;
  globalSeq: number;
  problemId: string;
}

export interface RawProblem {
  id: string;
  code: string;
  judge: Judge;
  topicsRow: number | null;
  tagsRaw: string | null;
  family: string;
  subtopics: string[];
  difficulty: number | null;
  quality: number | null;
  catCode: number | string | null;
  cfRating: number | null;
  /** Indexes into `placements` (globalSeq). */
  placements: number[];
}

export interface RawLessonVideo {
  title: string;
  url: string;
  sourceRow: number;
  sourceCol: number;
}

export interface RawLessonGroup {
  id: string;
  level: LevelId;
  videos: RawLessonVideo[];
  /** The level `seq` of the first problem after the group; null when no problem follows. */
  beforeSeq: number | null;
}

export interface PacingStep {
  /** Upper bound of the difficulty band, inclusive; null for the last band. */
  maxLevel: number | null;
  minutes: number;
}

export interface CatalogFile {
  catalogVersion: string;
  source: { file: string; sha256: string; tabs: string[]; topicsTabRows: number };
  kindByFill: Record<string, Kind>;
  pacing: { sourceRow: number; steps: PacingStep[] };
  levels: { id: LevelId; seq: number; count: number }[];
  topics: { id: string; label: string; placements: number }[];
  lessonGroups: RawLessonGroup[];
  placements: RawPlacement[];
  problems: RawProblem[];
  notes: Record<string, unknown>[];
}
