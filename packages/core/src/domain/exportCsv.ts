/**
 * Progress for spreadsheets (H-18): one row per sheet row, in sheet order, with the personal
 * history of its problem. Export only; restoring uses the JSON backup, which the shell writes.
 */
import type { Catalog } from '../catalog/model';
import { runningMs } from './attempt';
import { firstAcceptance, problemStatus, type Ledger, type ProblemStatus } from './ledger';
import { localDate } from './time';
import type { Stamp } from './types';

export const CSV_COLUMNS = [
  'Level',
  '#',
  'Code',
  'Name',
  'Judge',
  'Topic',
  'Status',
  'Accepted on',
  'Attempts',
  'Time (min)',
  'URL',
] as const;

const STATUS_TEXT: Record<ProblemStatus, string> = {
  todo: 'Not started',
  deferred: 'Deferred',
  helped: 'Accepted with help',
  accepted: 'Accepted',
};

/** RFC 4180 field: quoted when it holds a comma, quote or line break. */
function field(v: string | number): string {
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** The CSV text, CRLF line ends and a BOM so spreadsheet apps read it as UTF-8. */
export function progressCsv(
  catalog: Catalog,
  ledger: Ledger,
  topicLabel: (id: string) => string,
  now: Stamp | null,
): string {
  const lines = [CSV_COLUMNS.join(',')];
  for (const p of catalog.placements) {
    const problem = catalog.problem(p.problemId);
    const rec = ledger.byProblem.get(p.problemId);
    const counted = (rec?.attempts ?? []).filter((x) => !x.state.wasReset && runningMs(x.state, now) > 0);
    const ms = counted.reduce((a, x) => a + runningMs(x.state, now), 0);
    const accepted = firstAcceptance(rec);
    lines.push(
      [
        p.level,
        p.seq,
        problem.code,
        p.name,
        problem.judge,
        topicLabel(problem.family),
        STATUS_TEXT[problemStatus(rec, now)],
        accepted ? localDate(accepted.wall) : '',
        counted.length,
        Math.round(ms / 60_000),
        p.url ?? '',
      ]
        .map(field)
        .join(','),
    );
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
