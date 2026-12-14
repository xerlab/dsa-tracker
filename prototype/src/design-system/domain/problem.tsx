import type { ReactNode } from 'react';
import { Icon, type IconName } from '../icons/Icon';
import { IconButton, Dot } from '../primitives/controls';
import { formatDuration, spokenDuration } from './TimerRing';
import type { ProblemPreview, SheetRole } from '../../data/sample';
import s from './problem.module.css';

/* ------------------------------------------------------------------ */
/* Tag                                                                 */
/* ------------------------------------------------------------------ */
export function Tag({ children, tone = 'neutral', icon, title }: { children: ReactNode; tone?: 'neutral' | 'acc' | 'ok' | 'attention' | 'outline'; icon?: IconName; title?: string }) {
  return (
    <span className={s.tag} data-tone={tone} title={title}>
      {icon && <Icon name={icon} size={12} />}
      {children}
    </span>
  );
}

/**
 * The sheet's row colours, as explicit attributes. Labels follow the
 * author's own legend (Info tab, rows 59–62); colours are NOT copied —
 * the sheet's pastels would break the single-accent system.
 */
export const roleMeta: Record<Exclude<SheetRole, null>, { label: string; title: string; icon: IconName }> = {
  'knowledge-basic': { label: 'Knowledge', title: 'Basic knowledge problem on the lesson you just watched — don’t skip', icon: 'lesson' },
  'knowledge-advanced': { label: 'Knowledge+', title: 'Harder knowledge problem on an earlier lesson — don’t skip', icon: 'lesson' },
  easier: { label: 'Easier', title: 'Easier than this level, mixed in on purpose — don’t skip', icon: 'forward' },
};

export function RoleTag({ role }: { role: SheetRole }) {
  if (!role) return null;
  const m = roleMeta[role];
  return <Tag tone="outline" title={m.title}>{m.label}</Tag>;
}

/* ------------------------------------------------------------------ */
/* ProblemTitle — centre of the Actions Card                           */
/* ------------------------------------------------------------------ */
export interface ProblemTitleProps {
  problem: ProblemPreview;
  /** Blind practice: hide topic tags. */
  blind?: boolean;
  onOpen?: () => void;
  /** Extra inline tags after the title, e.g. "helped". */
  badges?: ReactNode;
  /** Hide the knowledge role tag (when the caller shows it another way). */
  hideKnowledgeTag?: boolean;
  /** Extra item(s) appended to the subtitle. */
  subExtra?: ReactNode;
  /** Render subExtra after the subtitle as a tag (no "·" separator). */
  subExtraAsTag?: boolean;
}

export function ProblemTitle({ problem, blind, onOpen, badges, hideKnowledgeTag, subExtra, subExtraAsTag }: ProblemTitleProps) {
  const topic = problem.tags[0];
  // Subtitle order (agreed): category · Codeforces rating · site · sheet level
  const parts: ReactNode[] = [
    blind ? (
      <span key="t" className={s.muted} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
        <Icon name="blind" size={12} /> topic hidden
      </span>
    ) : topic ? (
      <span key="t">{topic}</span>
    ) : (
      <span key="t" className={s.muted}>no category</span>
    ),
    problem.cfRating ? <span key="r" className="ds-tabular" title="Codeforces problem rating">{problem.cfRating}</span> : null,
    <span key="j">{problem.judge}</span>,
    <span key="l" title={problem.difficulty != null ? `Sheet level ${problem.level} · author’s difficulty ${problem.difficulty}/10` : `Sheet level ${problem.level}`}>{problem.level}</span>,
    subExtra && !subExtraAsTag ? <span key="x" style={{ display: 'inline-flex', alignItems: 'center' }}>{subExtra}</span> : null,
  ].filter(Boolean);
  return (
    <div className={s.titleBlock}>
      <div className={s.titleLine}>
        <button type="button" className={s.title} onClick={onOpen} title={`${problem.name} — open on ${problem.judge} (does not start the timer)`}>
          {problem.name}
        </button>
        {!(hideKnowledgeTag && problem.role?.startsWith('knowledge')) && <RoleTag role={problem.role} />}
        {badges}
      </div>
      <div className={s.subtitle}>
        {parts.map((p, i) => (
          <span key={i} style={{ display: 'contents' }}>
            {i > 0 && <span className={s.sep}>·</span>}
            {p}
          </span>
        ))}
        {subExtra && subExtraAsTag && <span style={{ display: 'inline-flex', marginInlineStart: 4 }}>{subExtra}</span>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ProblemActions — prev · accepted · video · next                     */
/* ------------------------------------------------------------------ */
export interface ProblemActionsProps {
  accepted?: boolean;
  hasVideo?: boolean;
  canPrev?: boolean;
  canNext?: boolean;
  onPrev?: () => void;
  onAccept?: () => void;
  onVideo?: () => void;
  onNext?: () => void;
}

export function ProblemActions({ accepted, hasVideo, canPrev = true, canNext = true, onPrev, onAccept, onVideo, onNext }: ProblemActionsProps) {
  return (
    <div className={s.actions} role="toolbar" aria-label="Problem actions">
      <IconButton icon="chevronLeft" label="Previous problem" disabled={!canPrev} onClick={onPrev} />
      <IconButton
        icon={accepted ? 'checkCircleFilled' : 'checkCircle'}
        label={accepted ? 'Accepted — click to undo' : 'Mark accepted'}
        on={accepted}
        tone="ok"
        iconSize={18}
        onClick={onAccept}
      />
      <IconButton icon="video" label={hasVideo ? 'Watch video solution' : 'No video solution in the sheet'} disabled={!hasVideo} onClick={onVideo} />
      <IconButton icon="chevronRight" label="Next problem" disabled={!canNext} onClick={onNext} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* AttemptStatus — far left of the bottom status row                   */
/* ------------------------------------------------------------------ */
export type AttemptStatusKind =
  | 'ready' | 'opening' | 'open-failed' | 'solving' | 'paused' | 'overtime'
  | 'verdict' | 'accepted' | 'deferred' | 'lesson';

export interface AttemptStatusProps {
  kind: AttemptStatusKind;
  attempt?: number;
  elapsed?: number;
  overBy?: number;
  verdict?: string;
  /** Optional inline action, e.g. "Undo" after accept or "Copy link" after a failed launch. */
  action?: ReactNode;
}

export function AttemptStatus({ kind, attempt = 1, elapsed = 0, overBy = 0, verdict, action }: AttemptStatusProps) {
  let lead: ReactNode;
  let text: ReactNode;
  let tone: 'neutral' | 'acc' | 'ok' | 'attention' = 'neutral';
  const nth = attempt > 1 ? ` · attempt ${attempt}` : '';
  switch (kind) {
    case 'ready':
      lead = <Dot variant="outline" />;
      text = <><strong>Ready</strong>{attempt > 1 ? ` · ${spokenDuration(elapsed)} already spent` : ' · not started'}</>;
      break;
    case 'opening':
      lead = <Dot color="var(--live)" />; tone = 'acc';
      text = <><strong>Tracking started</strong> · opening in browser…</>;
      break;
    case 'open-failed':
      lead = <Icon name="warning" size={12} color="var(--rose)" />; tone = 'attention';
      text = <><strong>Couldn’t open browser</strong> · timer is running</>;
      break;
    case 'solving':
      lead = <Dot color="var(--live)" pulse />; tone = 'acc';
      text = <><strong>Solving</strong>{nth}</>;
      break;
    case 'paused':
      lead = <Icon name="pause" size={10} color="var(--fg3)" />;
      text = <><strong>Paused</strong>{nth}</>;
      break;
    case 'overtime':
      lead = <Dot color="var(--rose)" pulse />; tone = 'attention';
      text = <><strong>{spokenDuration(overBy)} over target</strong> · keep going or defer</>;
      break;
    case 'verdict':
      lead = <Dot color="var(--rose)" />; tone = 'attention';
      text = <><strong>{verdict ?? 'Wrong answer'}</strong> · still solving</>;
      break;
    case 'accepted':
      lead = <Icon name="check" size={12} color="var(--ok-fg)" />; tone = 'ok';
      text = <><strong>Accepted</strong> · {spokenDuration(elapsed)}</>;
      break;
    case 'deferred':
      lead = <Icon name="defer" size={12} color="var(--fg3)" />;
      text = <><strong>Deferred</strong> · {spokenDuration(elapsed)} saved</>;
      break;
    case 'lesson':
      lead = <Icon name="lesson" size={12} color="var(--acc)" />; tone = 'acc';
      text = <><strong>Lesson</strong> · watch before the next set</>;
      break;
  }
  return (
    <span className={s.status} data-tone={tone} role="status">
      {lead}
      <span className={s.text}>{text}</span>
      {action && <span className={s.statusAction}>{action}</span>}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* SessionTimer — far right of the bottom status row                   */
/* ------------------------------------------------------------------ */
export function SessionTimer({ seconds, running }: { seconds: number; running?: boolean }) {
  return (
    <span className={s.session} title={`Practice session: ${spokenDuration(seconds)}${running ? '' : ' (paused)'}`}>
      <Icon name="clock" size={12} />
      <span className="ds-ltr-isolate">{formatDuration(seconds, { forceHours: true })}</span>
    </span>
  );
}

export function StatusRow({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className={s.statusRow}>
      {left}
      {right}
    </div>
  );
}
