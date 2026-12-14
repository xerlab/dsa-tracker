import { expect, it } from 'vitest';
import { CATALOG_VERSION, LEVEL_IDS, catalogFile } from './index';

it('exports the generated jts-7.0 catalog', () => {
  expect(catalogFile.catalogVersion).toBe(CATALOG_VERSION);
  expect(catalogFile.levels.map((l) => l.id)).toEqual(LEVEL_IDS);
});
