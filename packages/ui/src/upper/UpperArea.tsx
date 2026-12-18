/**
 * The upper area above the card (FR-50…69b): Problems · divider · History. `UpperArea` is presentational;
 * `useUpperArea` builds its data from the Tracker, so every view reads the same progress (BR-15) and an
 * accept shows everywhere at once (AC-43, FR-65).
 */
import {
  dayStats,
  historyIndex,
  localDate,
  type Catalog,
  type Challenge,
  type DayIndex,
  type HistoryMetric,
  type LevelId,
  type Stamp,
  type Tracker,
} from '@dsa/core';
import type { Palette } from '@dsa/design-system';
import { memo, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { HistoryPanel } from './HistoryPanel';
import type { DayCounts, DaySource } from './historyData';
import { ProblemsPanel, type ProblemsMode } from './ProblemsPanel';
import {
  problemRows,
  revisionRows,
  type ChallengeScope,
  type ProblemRow,
  type RevisionRow,
} from './problemsData';
import u from './upper.module.css';

export interface UpperAreaProps {
  rows: readonly ProblemRow[];
  topicLabel: (id: string) => string;
  currentProblemId?: string | undefined;
  palette: Palette;
  challenges: readonly ChallengeScope[];
  today: string;
  day: DaySource;
  problemsMode: ProblemsMode;
  level: LevelId;
  historyMetric: HistoryMetric;
  onModeChange?: (m: ProblemsMode) => void;
  onLevelChange?: (l: LevelId) => void;
  onMetricChange?: (m: HistoryMetric) => void;
  onChallenge?: (scope: ChallengeScope) => void;
  /** H-22: open a problem's page from the grid. */
  onOpenProblem?: (url: string, judge: string) => void;
  /** H-25: put a problem from the grid on the card. */
  onSolveNow?: (problemId: string) => void;
  /** H-21: the first day with activity (History pages back to it). */
  firstDay?: string | null;
  /** H-19 */
  revision?: readonly RevisionRow[];
  onRevise?: (problemId: string) => void;
}

export const UpperArea = memo(function UpperArea(p: UpperAreaProps) {
  return (
    <>
      <ProblemsPanel
        rows={p.rows}
        topicLabel={p.topicLabel}
        currentProblemId={p.currentProblemId}
        palette={p.palette}
        challenges={p.challenges}
        initialMode={p.problemsMode}
        initialLevel={p.level}
        {...(p.onModeChange ? { onModeChange: p.onModeChange } : {})}
        {...(p.onLevelChange ? { onLevelChange: p.onLevelChange } : {})}
        {...(p.onChallenge ? { onChallenge: p.onChallenge } : {})}
        {...(p.revision ? { revision: p.revision } : {})}
        {...(p.onRevise ? { onRevise: p.onRevise } : {})}
        {...(p.onOpenProblem ? { onOpenProblem: p.onOpenProblem } : {})}
        {...(p.onSolveNow ? { onSolveNow: p.onSolveNow } : {})}
      />
      <div className={u.divider} />
      <HistoryPanel
        today={p.today}
        day={p.day}
        initialMetric={p.historyMetric}
        firstDay={p.firstDay ?? null}
        {...(p.onMetricChange ? { onMetricChange: p.onMetricChange } : {})}
      />
    </>
  );
});

/** Day counts from the ledger's day index (components.md B.4). */
export function daySource(index: DayIndex): DaySource {
  const cache = new Map<string, DayCounts>();
  return (key) => {
    let c = cache.get(key);
    if (!c) {
      const s = dayStats(index, key);
      c = {
        solved: s.solved,
        helped: s.helped,
        deferred: s.deferred,
        minutes: s.minutes,
        solvedMinutes: s.items
          .filter((i) => i.outcome === 'accepted' || i.outcome === 'helped')
          .reduce((a, i) => a + i.minutes, 0),
      };
      cache.set(key, c);
    }
    return c;
  };
}

const MINUTE = 60_000;

/**
 * Data for the upper area. Rebuilt when the tracker changes and once a minute (running time adds minutes),
 * not on every clock frame.
 */
export function useUpperArea(opts: { tracker: Tracker; catalog: Catalog; clock: { now(): Stamp } }): Pick<
  UpperAreaProps,
  'rows' | 'topicLabel' | 'challenges' | 'today' | 'day'
> & {
  revision: readonly RevisionRow[];
  firstDay: string | null;
} {
  const { tracker, catalog, clock } = opts;
  const version = useSyncExternalStore(
    useCallback((fn: () => void) => tracker.subscribe(fn), [tracker]),
    () => tracker.version,
  );
  const [minute, setMinute] = useState(() => Math.floor(Date.parse(clock.now().wall) / MINUTE));
  useEffect(() => {
    const t = window.setInterval(() => setMinute(Math.floor(Date.parse(clock.now().wall) / MINUTE)), 1000);
    return () => window.clearInterval(t);
  }, [clock]);

  const labels = useMemo(() => new Map(catalog.topics.map((t) => [t.id, t.label])), [catalog]);
  const topicLabel = useCallback((id: string) => labels.get(id) ?? id, [labels]);

  return useMemo(() => {
    void version;
    void minute;
    const now = clock.now();
    const index = historyIndex(tracker.ledger, now);
    return {
      rows: problemRows(catalog, tracker.status, tracker.ledger, now),
      revision: revisionRows(catalog, tracker.ledger, now),
      topicLabel,
      challenges: tracker.challenges.map((c: Challenge) => ({
        kind: c.kind,
        level: c.level,
        topic: c.topic,
      })),
      today: localDate(now.wall),
      day: daySource(index),
      firstDay: [...index.keys()].sort()[0] ?? null,
    };
  }, [tracker, catalog, clock, topicLabel, version, minute]);
}
