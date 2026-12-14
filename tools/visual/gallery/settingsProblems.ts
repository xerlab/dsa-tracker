/**
 * The prototype's sheet rows as its Settings view reads them in the visual tools (P7.6). Its challenge
 * scope counts sheet rows, so a code listed twice in one level counts twice (UVA 11628 in C1). G-8 and
 * data-model.md (§ "Done count: unique by problem id") count each code once, as the app does. This copy
 * keeps the first row of each code within a level, so both sides of the parity test follow the documented
 * rule. Only prototype/src/explore/Settings.tsx gets it (vite.config.ts); the Problems block keeps every row.
 */
import { sheetProblems as rows } from '../../../prototype/src/data/problems';

const seen = new Set<string>();
export const sheetProblems = rows.filter((r) => {
  const key = `${r[2]}|${r[0]}`;
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
});
