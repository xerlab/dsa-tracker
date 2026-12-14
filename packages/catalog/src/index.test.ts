import { expect, it } from 'vitest';
import ratingsCache from '../data/codeforces-ratings.json';
import { CATALOG_VERSION, LEVEL_IDS, catalogFile } from './index';

it('exports the generated jts-7.0 catalog', () => {
  expect(catalogFile.catalogVersion).toBe(CATALOG_VERSION);
  expect(catalogFile.levels.map((l) => l.id)).toEqual(LEVEL_IDS);
});

it('takes Codeforces ratings only from the cached API response (FR-6)', () => {
  expect(ratingsCache.source).toBe('https://codeforces.com/api/problemset.problems');
  expect(Date.parse(ratingsCache.fetchedAt)).not.toBeNaN();
  const rated = catalogFile.problems.filter((p) => p.cfRating !== null);
  expect(rated.every((p) => p.judge === 'Codeforces')).toBe(true);
  expect(rated.length).toBe(ratingsCache.rated);
  const cached = new Set(Object.values(ratingsCache.ratings));
  expect(rated.every((p) => cached.has(p.cfRating!) && p.cfRating! % 100 === 0)).toBe(true);
});
