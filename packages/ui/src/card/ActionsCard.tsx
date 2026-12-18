/**
 * The Actions Card (components.md A.4, approved CardV3 variants): presentational only. The
 * controller (useActionsCard) owns the tracker, the flash and the timing; this renders one moment.
 * Ported from prototype/src/explore/v3.tsx + parts.tsx with the same anatomy, copy and CSS.
 */
import { spokenDuration, type SolvePhase } from '@dsa/core';
import {
  Clock,
  Dot,
  Icon,
  IconButton,
  KindTag,
  ProblemTitle,
  SessionTimer,
  Tag,
  TimerRing,
  type IconName,
} from '@dsa/design-system';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import c from './card.module.css';
import {
  clockInfo,
  fullVideoTitle,
  inAttempt,
  menuItems,
  shortVideoTitle,
  timerStateOf,
  type CardView,
  type JudgeTry,
  type MenuKey,
} from './view';
import type { LessonVideo } from '@dsa/core';
import { S, M, R } from '../strings';

export interface Flash {
  id: number;
  text: string;
  tone: 'neutral' | 'acc' | 'ok' | 'attention';
  icon: 'defer' | 'forward' | 'video' | 'check' | 'undo' | 'lesson' | 'warning' | 'pause';
  /** The inline action: "Undo" for undoable events, "Copy link" for EC-1. */
  action?: { label: string; run: () => void };
}

export interface CardHandlers {
  onTimer(): void;
  onAccept(): void;
  onVideo(): void;
  onOpenTitle(): void;
  onPrev(): void;
  onNext(): void;
  /** H-25: from an extra problem back to today's plan. */
  onBackToPlan?(): void;
  onReset(): void;
  onPhase(p: SolvePhase): void;
  onMenu(k: MenuKey): void;
  onToggleMode(): void;
  onOpenVideo(v: LessonVideo): void;
  onMarkWatched(v: LessonVideo): void;
}

export interface ActionsCardProps {
  view: CardView;
  flash: Flash | null;
  handlers: CardHandlers;
  /** Blind practice (FR-25; how it is switched on is OPEN OQ-7). */
  blind?: boolean;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  expanded?: boolean;
  onToggleExpand?: () => void;
  /** Upper area content (Problems + History, Phase 6). */
  upper?: ReactNode;
  onOpenSettings?: () => void;
}

const PHASES: { key: SolvePhase; label: string; icon: IconName }[] = [
  { key: 'read', label: 'Reading', icon: 'lesson' },
  { key: 'think', label: 'Thinking', icon: 'hint' },
  { key: 'code', label: 'Coding', icon: 'code' },
  { key: 'debug', label: 'Debugging', icon: 'bug' },
];
const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
const secOf = (ms: number) => Math.floor(ms / 1000);

function RingWithBadge({ v, h }: { v: CardView; h: CardHandlers }) {
  const on = v.phase === 'accepted';
  const label = on ? S.acceptedClickToUndo : S.markAccepted;
  return (
    <span className={c.ringWrap}>
      {on ? (
        <span className={c.doneRing} aria-hidden="true" />
      ) : (
        <TimerRing
          state={timerStateOf(v)}
          elapsed={secOf(v.elapsedMs)}
          {...(v.target != null ? { target: v.target } : {})}
          size={40}
          onActivate={h.onTimer}
        />
      )}
      <button
        type="button"
        className={c.acceptBadge}
        aria-pressed={on}
        onClick={h.onAccept}
        aria-label={label}
        title={label}
      >
        <Icon name="check12" size={10} />
      </button>
    </span>
  );
}

function CardClock({ v, h }: { v: CardView; h: CardHandlers }) {
  const ci = clockInfo(v);
  const running = v.phase === 'solving' || v.phase === 'opening';
  const hideReset = v.phase === 'untouched' || v.phase === 'accepted';
  return (
    <span className={c.clockStacked} title={`${ci.countdown ? 'Countdown' : 'Stopwatch'} · ${ci.caption}`}>
      <span className={c.clockDigits}>
        <button
          type="button"
          className={c.resetBtn}
          onClick={h.onReset}
          data-hidden={hideReset ? 'true' : undefined}
          tabIndex={hideReset ? -1 : undefined}
          aria-hidden={hideReset ? true : undefined}
          aria-label={S.resetTimerBackToReady}
          title={S.resetTimerStartedByMistake}
        >
          <Icon name="reset" size={16} />
        </button>
        <Clock seconds={ci.seconds} hundredths={running ? ci.hundredths : 0} tone={ci.tone} size={56} />
      </span>
    </span>
  );
}

/** Sequential slide between problems (prototype ProblemSwap): out toward the side you leave, then in. */
function ProblemSwap({ k, children }: { k: number; children: ReactNode }) {
  const [prev, setPrev] = useState<{ key: number; node: ReactNode; dir: 1 | -1 } | null>(null);
  const [last, setLast] = useState<{ key: number; node: ReactNode }>({ key: k, node: children });
  const [dir, setDir] = useState<1 | -1>(1);
  if (last.key !== k) {
    const d: 1 | -1 = k > last.key ? 1 : -1;
    const reduce =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) setPrev({ key: last.key, node: last.node, dir: d });
    setDir(d);
    setLast({ key: k, node: children });
  } else if (last.node !== children) {
    setLast({ key: k, node: children });
  }
  useEffect(() => {
    if (!prev) return;
    const t = window.setTimeout(() => setPrev(null), 340);
    return () => window.clearTimeout(t);
  }, [prev]);
  return (
    <div className={c.swap}>
      {prev && (
        <div key={`out-${prev.key}`} className={c.swapOut} data-dir={prev.dir} aria-hidden="true" inert>
          {prev.node}
        </div>
      )}
      <div key={`in-${k}`} className={prev ? c.swapIn : undefined} data-dir={dir}>
        {children}
      </div>
    </div>
  );
}

function PhaseIcons({ v, h }: { v: CardView; h: CardHandlers }) {
  return (
    <span className={c.phases} role="radiogroup" aria-label={S.solvingPhase}>
      {PHASES.map((p) => (
        <button
          key={p.key}
          type="button"
          role="radio"
          aria-checked={v.solvePhase === p.key}
          className={c.phaseCircle}
          data-ph={p.key}
          onClick={() => h.onPhase(p.key)}
          title={`${p.label} · ${mmss(v.phaseSec[p.key])}`}
          aria-label={`${p.label}, ${mmss(v.phaseSec[p.key])}`}
        >
          <Icon name={p.icon} size={16} />
        </button>
      ))}
    </span>
  );
}

function ModeToggle({
  countdown,
  disabled,
  onToggle,
}: {
  countdown: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const label = countdown ? S.countdownSwitchToStopwatch : S.stopwatchSwitchToCountdown;
  return (
    <button
      type="button"
      className={c.modeToggle}
      onClick={onToggle}
      disabled={disabled}
      aria-label={label}
      title={disabled ? S.timerModeLockedAfterAcceptance : label}
    >
      <span key={countdown ? 'cd' : 'sw'} className={c.modeGlyph}>
        <Icon name={countdown ? 'hourglass' : 'timer'} size={16} />
      </span>
    </button>
  );
}

function SessionRing({
  done,
  target,
  minutes,
  extra,
}: {
  done: number;
  target: number;
  minutes: number;
  /** H-25: problems solved today outside the plan; named in the tooltip, not in the ring. */
  extra: number;
}) {
  const pct = Math.min(1, target ? done / target : 0) * 100;
  const complete = done >= target;
  const color = complete ? 'var(--ok-fg)' : 'var(--acc)';
  const label = `${M.sessionLabel(done, target, complete, minutes)}${extra ? `, ${M.plusExtra(extra)}` : ''}`;
  return (
    <span className={c.ringTipWrap} tabIndex={0} aria-label={label}>
      <span className={c.ringBox} style={{ width: 18, height: 18 }}>
        <span
          className={c.miniRing}
          style={{ background: `conic-gradient(${color} 0 ${pct}%, var(--track) ${pct}% 100%)` }}
        />
      </span>
      <span role="tooltip" className={c.ringTip}>
        <b>{R.ofAccepted(done, target)}</b>
        <span>{complete ? S.todaysTargetReached : M.toGo(target - done)}</span>
        <span>{R.minPractised(minutes)}</span>
        {extra > 0 && <span>{M.plusExtra(extra)}</span>}
      </span>
    </span>
  );
}

function Switcher({ v, h }: { v: CardView; h: CardHandlers }) {
  if (v.extra)
    return (
      <button
        type="button"
        className={`${c.outBtn} ${c.backBtn}`}
        disabled={v.position.of === 0}
        onClick={() => h.onBackToPlan?.()}
        aria-label={S.backToPlan}
        title={S.backToPlan}
      >
        <Icon name="chevronLeft" size={14} />
        {S.today}
      </button>
    );
  const nextHi = v.phase === 'accepted' && v.canNext ? 'true' : undefined;
  const nextLabel =
    v.phase === 'untouched' || v.phase === 'accepted' ? S.nextProblem : S.nextProblemDefersThisOne;
  return (
    <span className={c.outline}>
      <button
        type="button"
        className={c.outBtn}
        aria-label={S.previousProblem}
        disabled={!v.canPrev}
        onClick={h.onPrev}
        title={S.previousProblem}
      >
        <Icon name="chevronLeft" size={14} />
      </button>
      <button
        type="button"
        className={c.outBtn}
        aria-label={nextLabel}
        disabled={!v.canNext}
        onClick={h.onNext}
        title={nextLabel}
        data-next={nextHi}
      >
        <Icon name="chevronRight" size={14} />
      </button>
    </span>
  );
}

const flashIcon: Record<Flash['icon'], IconName> = {
  defer: 'defer',
  forward: 'forward',
  video: 'video',
  check: 'check',
  undo: 'undo',
  lesson: 'lesson',
  warning: 'warning',
  pause: 'pause',
};
const toneColor = (t: Flash['tone']) =>
  t === 'ok' ? 'var(--ok-fg)' : t === 'acc' ? 'var(--acc)' : t === 'attention' ? 'var(--rose)' : 'var(--fg3)';

/** Thin segmented ring around the camera: one segment per video, watched ones filled. */
function ProgressSegments({ watched, total }: { watched: number; total: number }) {
  const r = 10.5;
  const cc = 12;
  const len = 2 * Math.PI * r;
  const gap = 2.2;
  const seg = len / total - gap;
  return (
    <svg className={c.wcRing} viewBox="0 0 24 24" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <circle
          key={i}
          cx={cc}
          cy={cc}
          r={r}
          fill="none"
          strokeWidth={1.5}
          data-on={i < watched ? 'true' : undefined}
          strokeDasharray={`${seg} ${len - seg}`}
          strokeDashoffset={-(i * (len / total)) + gap / 2}
          transform={`rotate(-90 ${cc} ${cc})`}
        />
      ))}
    </svg>
  );
}

/** Camera in a circle; hover shows ✓; click fills it green, then the next video shows (FR-41). */
function WatchedCircle({
  label,
  onDone,
  watched,
  total,
}: {
  label: string;
  onDone: () => void;
  watched: number;
  total: number;
}) {
  const [done, setDone] = useState(false);
  const cb = useRef(onDone);
  useEffect(() => {
    cb.current = onDone;
  });
  useEffect(() => {
    if (!done) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => cb.current(), reduce ? 0 : 520);
    return () => window.clearTimeout(t);
  }, [done]);
  return (
    <button
      type="button"
      className={c.watchCircle}
      data-done={done ? 'true' : undefined}
      onClick={() => setDone(true)}
      aria-label={M.markWatched(label)}
      title={S.markAsWatched}
    >
      {total > 1 && <ProgressSegments watched={watched} total={total} />}
      <span className={c.wcCam}>
        <Icon name="video" size={12} />
      </span>
      <svg className={c.wcCheck} viewBox="0 0 16 16" aria-hidden="true">
        <path d="M4 8.4l2.6 2.6L12 5.6" />
      </svg>
    </button>
  );
}

function WatchLine({ v, h, next }: { v: CardView; h: CardHandlers; next: LessonVideo }) {
  const total = v.watchFirst.length;
  const n = total - v.pendingVideos.length + 1;
  const full = fullVideoTitle(next.title);
  return (
    <span className={c.status} role="status">
      <WatchedCircle
        key={next.id}
        label={full}
        watched={n - 1}
        total={total}
        onDone={() => h.onMarkWatched(next)}
      />
      <span className={c.watchText}>
        <button
          type="button"
          className={c.videoLink}
          onClick={() => h.onOpenVideo(next)}
          title={M.watchBefore(n, total, full)}
        >
          {shortVideoTitle(next.title)}
        </button>
      </span>
    </span>
  );
}

/** Status line: a recent event (with its action) beats the watch-first line, which beats the status. */
export function StatusLine({ v, h, flash }: { v: CardView; h: CardHandlers; flash: Flash | null }) {
  if (flash) {
    return (
      <span className={c.status} role="status" key={flash.id}>
        <Icon name={flashIcon[flash.icon]} size={12} color={toneColor(flash.tone)} />
        <span className={c.statusText}>{flash.text}</span>
        {flash.action && (
          <button type="button" className={c.undo} onClick={flash.action.run}>
            {flash.action.label}
          </button>
        )}
      </span>
    );
  }
  const next = v.pendingVideos[0];
  if (next && v.phase === 'untouched') return <WatchLine v={v} h={h} next={next} />;

  const elapsed = secOf(v.elapsedMs);
  let lead: ReactNode = <Dot variant="outline" />;
  let text: ReactNode = null;
  const over = v.target ? elapsed - v.target : 0;
  switch (v.phase) {
    case 'untouched':
      text = (
        <>
          <b>{S.ready}</b>
          {v.target ? M.readyTarget(spokenDuration(v.target), v.targetFromSheet) : S.stopwatchSuffix}
        </>
      );
      break;
    case 'opening':
      lead = <Dot color="var(--live)" />;
      text = <>{R.opening(<b key="b">{S.trackingStarted}</b>, v.problem.judge)}</>;
      break;
    case 'solving':
      if (v.verdict) {
        lead = <Dot color="var(--rose)" />;
        // H-20: with the try trail, the pips say "still solving".
        text = v.tries?.length ? <b>{v.verdict}</b> : <>{R.stillSolving(<b key="v">{v.verdict}</b>)}</>;
      } else if (over > 0) {
        lead = <Dot color="var(--rose)" pulse />;
        text = <>{R.keepGoing(<b key="o">{R.pastTarget(spokenDuration(over))}</b>)}</>;
      } else {
        lead = <Dot color="var(--live)" pulse />;
        text = (
          <>
            <b>{S.solving}</b>
            {v.attempts > 1 ? M.attemptN(v.attempts) : ''}
          </>
        );
      }
      break;
    case 'paused':
      lead = <Icon name="pause" size={10} color="var(--fg3)" />;
      text = <>{R.pausedSoFar(<b key="b">{S.paused}</b>, spokenDuration(elapsed))}</>;
      break;
    case 'deferred':
      lead = <Icon name="defer" size={12} color="var(--fg3)" />;
      text = <>{R.deferredKept(<b key="b">{S.deferred}</b>, spokenDuration(elapsed))}</>;
      break;
    case 'accepted':
      lead = <Icon name="check" size={12} color="var(--ok-fg)" />;
      text = (
        <>
          <b>{S.accepted}</b> · {spokenDuration(elapsed)}
          {v.assisted ? ' · with help' : ''}
        </>
      );
      break;
  }
  const tries = v.phase === 'solving' && v.verdict ? (v.tries ?? []) : [];
  return (
    <span className={c.status} role="status">
      {lead}
      <span className={c.statusText}>{text}</span>
      {tries.length > 0 && <TryTrail tries={tries} />}
    </span>
  );
}

/**
 * H-20 try trail: one pip per rejected Codeforces submission of this attempt, oldest first; the latest is
 * solid, older ones faded, a compilation error hollow. The tooltip lists each try with its time.
 */
const TRAIL_MAX = 8;
function TryTrail({ tries }: { tries: readonly JudgeTry[] }) {
  const shown = tries.slice(-TRAIL_MAX);
  const label = tries.map((t) => M.tryAt(t.at, t.text)).join('\n');
  return (
    <span className={c.tries} title={label} aria-label={label}>
      {tries.length > TRAIL_MAX && <span className={c.triesMore}>+{tries.length - TRAIL_MAX}</span>}
      {shown.map((t, i) => (
        <span
          key={i}
          className={c.try}
          data-compile={t.compile ? 'true' : undefined}
          data-last={i === shown.length - 1 ? 'true' : undefined}
        />
      ))}
    </span>
  );
}

function MoreMenu({ v, h }: { v: CardView; h: CardHandlers }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <span className={c.menuWrap} ref={ref}>
      <IconButton
        icon="problemActions"
        label={S.problemActions}
        size={28}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
      />
      {open && (
        <span className={c.menu} role="menu">
          {menuItems(v).map((i) => (
            <button
              key={i.k}
              type="button"
              role="menuitem"
              className={c.menuItem}
              data-danger={i.danger ? 'true' : undefined}
              onClick={() => {
                h.onMenu(i.k);
                setOpen(false);
              }}
            >
              <Icon name={i.icon as IconName} size={14} />
              <span>
                {i.label}
                {i.hint && <em>{i.hint}</em>}
              </span>
            </button>
          ))}
        </span>
      )}
    </span>
  );
}

export function ActionsCard({
  view: v,
  flash,
  handlers: h,
  blind,
  theme,
  onToggleTheme,
  expanded,
  onToggleExpand,
  upper,
  onOpenSettings,
}: ActionsCardProps) {
  const p = v.problem;
  const isKnowledge = p.kind === 'knowledge' || p.kind === 'knowledge_hard';
  const videos = v.watchFirst;
  const bookTip = videos.length
    ? M.knowledgeVideos(videos.map((vd) => vd.title.replace(/^Watch\s*-\s*/i, '').replace(/\s*-\s*/g, ' – ')))
    : S.knowledgeProblemPractisesALesson;
  const badges = (
    <>
      {v.extra && (
        <Tag tone="acc" title={S.extraTip}>
          {S.extra}
        </Tag>
      )}
      {p.kind === 'easier' && <KindTag kind="easier" />}
      {v.assisted && v.phase !== 'untouched' && (
        <Tag tone="acc" title={S.aSolutionVideoOrOther}>
          {S.helped}
        </Tag>
      )}
      {p.videoUrl && (
        <button
          type="button"
          className={c.inlineIcon}
          data-on={v.assisted ? 'true' : undefined}
          onClick={h.onVideo}
          aria-label={S.watchVideoSolutionCountsAs}
          title={S.videoSolutionCountsAsHelp}
        >
          <Icon name={v.assisted ? 'videoFilled' : 'video'} size={16} />
        </button>
      )}
    </>
  );
  const knowEl =
    isKnowledge || videos.length > 0 ? (
      <span className={c.kInline} title={bookTip}>
        <Icon name="graduation" size={12} />
        {S.knowledge}
      </span>
    ) : undefined;

  const top = (
    <div className={c.problemRow}>
      <RingWithBadge v={v} h={h} />
      <div className={c.titleWrap}>
        <ProblemTitle
          name={p.name}
          judge={p.judge}
          level={p.level}
          topic={p.topic}
          cfRating={p.cfRating}
          difficulty={p.difficulty}
          blind={!!blind}
          onOpen={h.onOpenTitle}
          badges={badges}
          subExtra={knowEl}
        />
      </div>
      <CardClock v={v} h={h} />
    </div>
  );

  return (
    <section className={c.card} aria-label={S.currentProblem}>
      {onToggleExpand && (
        <div
          className={c.upper}
          data-open={expanded ? 'true' : undefined}
          aria-hidden={!expanded}
          inert={!expanded}
        >
          <div>
            {upper ?? (
              <div className={c.upperInner}>
                <b>{S.activityHistory}</b>
                <span>{S.upperPartOfTheTray}</span>
              </div>
            )}
            <div className={c.upperSep} />
          </div>
        </div>
      )}
      <div className={c.menuRow}>
        {onToggleExpand && (
          <button
            type="button"
            className={c.expandBtn}
            onClick={onToggleExpand}
            aria-expanded={!!expanded}
            aria-label={expanded ? S.collapseHistory : S.showActivityHistory}
            title={expanded ? 'Collapse' : S.activityHistory}
          >
            <Icon name={expanded ? 'chevronDown' : 'chevronUp'} size={16} />
          </button>
        )}
        <div className={c.trailing}>
          <MoreMenu v={v} h={h} />
        </div>
        <ModeToggle countdown={v.countdown} disabled={v.phase === 'accepted'} onToggle={h.onToggleMode} />
        {onToggleTheme && (
          <button
            type="button"
            className={c.modeToggle}
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? S.switchToLightMode : S.switchToDarkMode}
            title={theme === 'dark' ? S.lightMode : S.darkMode}
          >
            <span key={theme} className={c.modeGlyph}>
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
            </span>
          </button>
        )}
        {onOpenSettings && (
          <button
            type="button"
            className={c.modeToggle}
            onClick={onOpenSettings}
            aria-label={S.settings}
            title={S.settings}
          >
            <Icon name="settings" size={16} />
          </button>
        )}
      </div>
      <ProblemSwap k={v.index}>{top}</ProblemSwap>
      <div className={c.bar}>
        <span className={c.barLeft}>
          <StatusLine v={v} h={h} flash={flash} />
        </span>
        <span className={c.barCenter} data-show={inAttempt(v) ? 'true' : undefined}>
          <PhaseIcons v={v} h={h} />
        </span>
        <span className={c.barRight}>
          <Switcher v={v} h={h} />
          <span className={c.dotSep} aria-hidden="true" />
          {v.extra ? (
            <SessionTimer
              seconds={secOf(v.extraMs ?? 0)}
              running={v.sessionRunning}
              title={M.extraTime(spokenDuration(secOf(v.extraMs ?? 0)))}
            />
          ) : (
            <SessionTimer seconds={secOf(v.sessionMs)} running={v.sessionRunning} />
          )}
          <SessionRing
            done={v.acceptedToday}
            target={v.dailyTarget}
            minutes={Math.floor(v.sessionMs / 60_000)}
            extra={v.extraToday ?? 0}
          />
        </span>
      </div>
    </section>
  );
}
