/**
 * Real rows from Junior Training Sheet V7.0, used only to preview components.
 * The full problem-bank model is defined in the app-structure phase; this is
 * the minimum shape the components need.
 */
export type SheetRole = 'knowledge-basic' | 'knowledge-advanced' | 'easier' | null;

export interface ProblemPreview {
  code: string;
  name: string;
  level: 'A' | 'B' | 'C1' | 'C2' | 'D1' | 'D2' | 'D3';
  judge: string;
  /** Author's difficulty, 0.5–6.25 / 10. Null for the 261 rows missing from the Topics tab. */
  difficulty: number | null;
  /** Free-text tags from the Topics tab, first tag = family. */
  tags: string[];
  /** Codeforces problem rating (e.g. 800–3500). Null for non-Codeforces judges or unrated. Production: Codeforces API, cached locally. */
  cfRating?: number | null;
  /** P1–P5 ideas quality, null = unrated ("normal"). */
  quality: 1 | 2 | 3 | 4 | 5 | null;
  role: SheetRole;
  videoUrl: string | null;
}

export const sampleProblems: ProblemPreview[] = [
  { code: 'CF515-D2-C', name: 'Drazil and Factorial', level: 'C1', judge: 'Codeforces', cfRating: 1400, difficulty: 4, tags: ['greedy', 'math'], quality: null, role: null, videoUrl: 'https://www.youtube.com/watch?v=QEh0ugyYPUw' },
  { code: 'CF371-D2-B', name: 'Fox Dividing Cheese', level: 'C1', judge: 'Codeforces', difficulty: 2.5, tags: ['math', 'factorial'], quality: null, role: 'knowledge-basic', videoUrl: 'https://www.youtube.com/watch?v=s9jsw8Uj4uI' },
  { code: 'CF437-D2-B', name: 'The Child and Set', level: 'C1', judge: 'Codeforces', cfRating: 1500, difficulty: 2.5, tags: ['greedy', 'sorting', 'bitmasks'], quality: null, role: 'easier', videoUrl: null },
  { code: 'CF474-D2-D', name: 'Flowers', level: 'D1', judge: 'Codeforces', difficulty: 4.5, tags: ['dp', 'dp_counting'], quality: 2, role: null, videoUrl: 'https://www.youtube.com/watch?v=uRCruqJOQXw' },
  { code: 'SPOJ BOTTOM', name: 'The Bottom of a Graph', level: 'D3', judge: 'SPOJ', difficulty: 3, tags: ['graph', 'scc'], quality: null, role: 'knowledge-basic', videoUrl: null },
  { code: 'UVA 10168', name: 'Summation of Four', level: 'C1', judge: 'UVa', cfRating: null, difficulty: 4, tags: ['math', 'sieve'], quality: null, role: 'knowledge-basic', videoUrl: 'https://www.youtube.com/watch?v=BztjeBZmzco' },
  { code: 'CF66-D2-B', name: 'Petya and Countryside', level: 'B', judge: 'Codeforces', difficulty: 2, tags: ['adhoc'], quality: null, role: null, videoUrl: 'https://www.youtube.com/watch?v=XRgCL-gVU7M' },
];

/** Problem counts parsed per level (pre-dedup). */
export const levelTotals = { A: 205, B: 177, C1: 162, C2: 167, D1: 147, D2: 144, D3: 156 } as const;
