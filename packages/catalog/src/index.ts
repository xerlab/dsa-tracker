/** Phase 1 adds the importer output (jts-7.0) and its loader types here. */

export const CATALOG_VERSION = 'jts-7.0';

/** Level tabs in sheet order with their expected row counts (data-model.md §1.1). */
export const LEVELS = [
  { id: 'A', rows: 205 },
  { id: 'B', rows: 177 },
  { id: 'C1', rows: 162 },
  { id: 'C2', rows: 167 },
  { id: 'D1', rows: 147 },
  { id: 'D2', rows: 144 },
  { id: 'D3', rows: 156 },
] as const;

export type LevelId = (typeof LEVELS)[number]['id'];
