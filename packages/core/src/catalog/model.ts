/** Typed, read-only curriculum model built from the shipped jts-7.0 catalog (data-model.md §2). */
import type { Judge, Kind, LevelId, PacingStep } from '@dsa/catalog';

export type { Judge, Kind, LevelId, PacingStep };

/** One row of a level tab. A code can appear in more than one placement (G-8). */
export interface Placement {
  /** `${level}:${seq}`: unique and stable within a catalog version. */
  readonly key: string;
  readonly level: LevelId;
  readonly seq: number;
  readonly globalSeq: number;
  readonly sourceRow: number;
  readonly problemId: string;
  /** The sheet's name, or the code when the sheet has none (EC-11). */
  readonly name: string;
  readonly hasSheetName: boolean;
  readonly url: string | null;
  readonly kind: Kind | null;
  readonly videoUrl: string | null;
  readonly videoSource: 'formula' | 'hyperlink' | null;
  readonly resources: readonly { readonly label: string; readonly url: string }[];
  readonly lessonGroupId: string | null;
}

/** One canonical code: one identity and one personal history (FR-8, G-8). */
export interface Problem {
  readonly id: string;
  readonly code: string;
  readonly judge: Judge;
  /** First tag of the Topics tab, or 'untagged' (FR-4, G-7). */
  readonly family: string;
  /** Tags after the first, as written, lower-case (FR-66). */
  readonly subtopics: readonly string[];
  readonly tagsRaw: string | null;
  /** Sheet difficulty /10; null for untagged rows (EC-9). */
  readonly difficulty: number | null;
  /** Codeforces only (FR-6). */
  readonly cfRating: number | null;
  readonly placements: readonly Placement[];
}

export interface Level {
  readonly id: LevelId;
  readonly seq: number;
  readonly placements: readonly Placement[];
}

export interface Topic {
  readonly id: string;
  readonly label: string;
  /** Placements whose problem has this family (sheet rows, not unique codes). */
  readonly placementCount: number;
}

export interface LessonVideo {
  /** Stable within a catalog version: `${level}:r${row}c${col}`. */
  readonly id: string;
  readonly title: string;
  readonly url: string;
}

export interface LessonGroup {
  readonly id: string;
  readonly level: LevelId;
  readonly videos: readonly LessonVideo[];
  /** Level seq of the first problem the group precedes (G-3); null when none follows. */
  readonly beforeSeq: number | null;
}

export interface Catalog {
  readonly version: string;
  readonly levels: readonly Level[];
  readonly placements: readonly Placement[];
  readonly problems: ReadonlyMap<string, Problem>;
  /** Sorted by placement count, Untagged last (G-7). */
  readonly topics: readonly Topic[];
  readonly lessonGroups: readonly LessonGroup[];
  readonly pacing: readonly PacingStep[];
  level(id: LevelId): Level;
  problem(id: string): Problem;
  placement(level: LevelId, seq: number): Placement | undefined;
  lessonGroup(id: string): LessonGroup | undefined;
}
