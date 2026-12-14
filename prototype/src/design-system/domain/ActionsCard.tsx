import type { ReactNode } from 'react';
import { TimerRing, type TimerState } from './TimerRing';
import { AttemptStatus, ProblemActions, ProblemTitle, SessionTimer, type AttemptStatusProps } from './problem';
import type { ProblemPreview } from '../../data/sample';

/**
 * Actions Card (concept paper §13.2) assembled from the parts above.
 *  Main row:   [timer] [title + subtitle] [‹ ✓ ▶ ›]
 *  Status row: attempt status ……………… session timer
 * Layout rhythm borrows Mawaqeet's Today view + footer row
 * (padding 20/0, footer border-top line, padding-top 14, gap 12).
 */
export interface ActionsCardProps {
  problem: ProblemPreview;
  timer: { state: TimerState; elapsed: number; target?: number };
  status: AttemptStatusProps;
  sessionSeconds: number;
  sessionRunning?: boolean;
  accepted?: boolean;
  blind?: boolean;
  canPrev?: boolean;
  canNext?: boolean;
  /** Replaces the title block, e.g. for a lesson item. */
  titleOverride?: ReactNode;
  onTimer?: () => void;
  onAccept?: () => void;
}

export function ActionsCard(p: ActionsCardProps) {
  return (
    <section aria-label="Current problem" style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 0' }}>
        <TimerRing {...p.timer} onActivate={p.onTimer} />
        {p.titleOverride ?? <ProblemTitle problem={p.problem} blind={p.blind} />}
        <ProblemActions
          accepted={p.accepted}
          hasVideo={!!p.problem.videoUrl}
          canPrev={p.canPrev}
          canNext={p.canNext}
          onAccept={p.onAccept}
        />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, borderTop: '1px solid var(--line)', paddingTop: 12, fontSize: 12, lineHeight: '16px', color: 'var(--fg3)' }}>
        <AttemptStatus {...p.status} />
        <SessionTimer seconds={p.sessionSeconds} running={p.sessionRunning} />
      </div>
    </section>
  );
}
