import data from '../data/jts-7.0.json';
import type { CatalogFile, LevelId } from './types';

export type * from './types';

export const CATALOG_VERSION = 'jts-7.0';

/** The generated jts-7.0 catalog (build-time import of the sheet; never parsed at runtime). */
export const catalogFile = data as unknown as CatalogFile;

export const LEVEL_IDS: readonly LevelId[] = ['A', 'B', 'C1', 'C2', 'D1', 'D2', 'D3'];
