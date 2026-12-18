/**
 * The Actions Card view model: everything the card renders for one moment, derived from the
 * tracker state and the catalog (pure, no React). Mirrors the prototype's CardModel and
 * clockInfo / timerStateOf (prototype/src/explore/parts.tsx), fed by real data.
 */
import {
  DAILY_TARGET,
  formatDuration,
  SOLVE_PHASES,
  isExtra,
  isStarting,
  localDate,
  phaseMs,
  plannedNeighbor,
  runningMs,
  sessionProgress,
  targetFor,
  type Catalog,
  type LessonVideo,
  type Placement,
  type Problem,
  type SolvePhase,
  type Stamp,
  type Tracker,
  type TrayStatus,
} from '@dsa/core';
import { S, M } from '../strings';

export type CardPhase = 'untouched' | 'opening' | 'solving' | 'paused' | 'deferred' | 'accepted';
export type TimerState = 'ready' | 'starting' | 'running' | 'paused' | 'overtime' | 'accepted';
export type Tone = 'default' | 'muted' | 'attention' | 'ok';

export interface CardProblem {
  problemId: string;
  name: string;
  url: string | null;
  judge: string;
  level: string;
  /** Family id as the sheet writes it ("math"); null for untagged ("no category"). */
  topic: string | null;
  cfRating: number | null;
  difficulty: number | null;
  kind: Placement['kind'];
  videoUrl: string | null;
  resources: Placement['resources'];
}

/** H-20: one Codeforces submission of the current attempt that wasn't accepted. */
export interface JudgeTry {
  /** "Wrong answer on test 4". */
  text: string;
  /** Local time it was judged, "19:42". */
  at: string;
  /** Compilation error: the code never ran. */
  compile: boolean;
}

export interface CardView {
  index: number;
  problem: CardProblem;
  phase: CardPhase;
  /** Recorded running time of the current attempt. */
  elapsedMs: number;
  /** Countdown target in seconds; undefined in stopwatch mode (prototype `target`). */
  target: number | undefined;
  /** The target the attempt has (or would get at its start), for the Ready status line. */
  targetSec: number | null;
  targetFromSheet: boolean;
  countdown: boolean;
  assisted: boolean;
  verdict: string | null;
  /** H-20: Codeforces submissions of this attempt that weren't accepted, oldest first (the try trail). */
  tries?: readonly JudgeTry[];
  /** Started attempts on this problem (the status says "attempt N" from the second one). */
  attempts: number;
  solvePhase: SolvePhase;
  phaseSec: Record<SolvePhase, number>;
  sessionMs: number;
  sessionRunning: boolean;
  position: { n: number; of: number };
  canPrev: boolean;
  canNext: boolean;
  /** Accepted today toward the daily target (extras left out, H-25). */
  acceptedToday: number;
  dailyTarget: number;
  /** H-25: the problem was chosen with "Solve now", outside today's plan. */
  extra?: boolean;
  /** H-25: extras accepted today, and the time spent on them today. */
  extraToday?: number;
  extraMs?: number;
  /** All "Watch –" videos the sheet puts right before this problem, and those still unwatched. */
  watchFirst: readonly LessonVideo[];
  pendingVideos: readonly LessonVideo[];
}

export function problemOf(catalog: Catalog, placement: Placement): CardProblem {
  const p: Problem = catalog.problem(placement.problemId);
  return {
    problemId: p.id,
    name: placement.name,
    url: placement.url,
    judge: p.judge,
    level: placement.level,
    topic: p.family === 'untagged' ? null : p.family,
    cfRating: p.cfRating,
    difficulty: p.difficulty,
    kind: placement.kind,
    videoUrl: placement.videoUrl,
    resources: placement.resources,
  };
}

/**
 * The lesson videos of this placement's problem set: the group the sheet puts before the set the
 * placement belongs to (FR-5, FR-40, G-3; data-model.md "watch-first videos preceding the problem's set").
 * Every problem of the set offers them until they are watched, as the prototype's UVA 10168 does.
 */
export function watchFirstOf(catalog: Catalog, placement: Placement): readonly LessonVideo[] {
  if (!placement.lessonGroupId) return [];
  const g = catalog.lessonGroup(placement.lessonGroupId);
  return g && g.level === placement.level && g.beforeSeq !== null && g.beforeSeq <= placement.seq
    ? g.videos
    : [];
}

export function buildCardView(
  tracker: Tracker,
  catalog: Catalog,
  now: Stamp,
  index: number,
): CardView | null {
  const today = localDate(now.wall);
  const plan = tracker.plan(today);
  if (plan.length === 0) return null;
  const i = Math.min(Math.max(0, index), plan.length - 1);
  const item = plan[i]!;
  const placement =
    catalog.placements.find((p) => p.globalSeq === item.globalSeq) ??
    catalog.problem(item.problemId).placements[0]!;
  const problem = problemOf(catalog, placement);
  const settings = tracker.settings;
  const cur = tracker.attemptOf(item.problemId);
  const state = cur?.state;
  const countdown = settings.session.clock === 'countdown';

  let phase: CardPhase = 'untouched';
  if (state) {
    switch (state.phase) {
      case 'running':
        phase = isStarting(state, now) ? 'opening' : 'solving';
        break;
      case 'paused':
        phase = 'paused';
        break;
      case 'deferred':
        phase = 'deferred';
        break;
      case 'accepted':
        phase = 'accepted';
        break;
      default:
        phase = 'untouched';
    }
  }
  const prospective = targetFor(settings.session, catalog.pacing, problem.difficulty);
  // BR-10: once started, the attempt's own frozen target; before that, what a start would freeze.
  const frozen = cur && state && state.started ? cur.attempt : null;
  const targetSec = frozen ? frozen.targetSec : prospective.targetSec;
  const targetFromSheet = frozen ? frozen.targetSource === 'sheet' : prospective.source === 'sheet';
  const elapsedMs = state ? runningMs(state, now) : 0;
  const pms = state ? phaseMs(state, now) : null;
  const phaseSec = Object.fromEntries(
    SOLVE_PHASES.map((ph) => [ph, pms ? Math.floor(pms[ph] / 1000) : 0]),
  ) as Record<SolvePhase, number>;
  const rec = tracker.ledger.byProblem.get(item.problemId);
  const attempts = rec ? rec.attempts.filter((a) => a.state.started).length : 0;
  const watchFirst = watchFirstOf(catalog, placement);
  // H-20: the judge's rejected tries in this attempt; the latest one words the verdict.
  const tries: JudgeTry[] = (state?.judgeTries ?? []).map((t) => ({
    text: M.cfVerdict(t.verdict, t.test),
    at: t.submittedAt.slice(11, 16),
    compile: t.verdict === 'COMPILATION_ERROR',
  }));
  const lastTry = tries.at(-1);
  const extra = isExtra(item);
  const extraToday = tracker.extrasAccepted(today);
  const running = tracker.running();
  const planned = plan.filter((x) => !isExtra(x));
  const sp = sessionProgress(tracker.status, catalog.problems.keys(), today, 0, DAILY_TARGET);

  return {
    index: i,
    problem,
    phase,
    elapsedMs,
    target: countdown && targetSec != null ? targetSec : undefined,
    targetSec,
    targetFromSheet,
    countdown,
    assisted: state?.assisted ?? false,
    verdict: phase === 'accepted' ? null : (state?.verdict ?? (lastTry ? lastTry.text : null)),
    tries,
    attempts,
    solvePhase: state?.solvePhase ?? 'read',
    phaseSec,
    sessionMs: tracker.sessionRunningMs(now),
    // The clock shown belongs to the card's kind: the session's, or the extras' own (H-25).
    sessionRunning: !!running && tracker.isExtraToday(running.attempt.problemId) === extra,
    position: { n: planned.indexOf(item) + 1, of: planned.length },
    canPrev: !extra && plannedNeighbor(plan, i, -1) !== null,
    canNext: !extra && plannedNeighbor(plan, i, 1) !== null,
    acceptedToday: sp.accepted - extraToday,
    dailyTarget: sp.target,
    extra,
    extraToday,
    extraMs: extra ? tracker.extraMs(today, now) : 0,
    watchFirst,
    pendingVideos: watchFirst.filter((v) => !tracker.watched(v.id)),
  };
}

/** Ring state (prototype timerStateOf). */
export function timerStateOf(v: CardView): TimerState {
  const sec = Math.floor(v.elapsedMs / 1000);
  switch (v.phase) {
    case 'untouched':
      return 'ready';
    case 'opening':
      return 'starting';
    case 'solving':
      return v.target && sec > v.target ? 'overtime' : 'running';
    case 'paused':
    case 'deferred':
      return v.elapsedMs > 0 ? 'paused' : 'ready';
    case 'accepted':
      return 'accepted';
  }
}

/**
 * The big clock (prototype clockInfo): countdown shows time left, then the time past the target
 * (no "+", FR-32); stopwatch and accepted show elapsed. `hundredths` count down inside the second
 * while a countdown is still before its target, and up otherwise.
 */
export function clockInfo(v: CardView) {
  const cd = v.target != null;
  const targetMs = (v.target ?? 0) * 1000;
  const over = cd && v.elapsedMs > targetMs;
  const shownMs =
    cd && v.phase !== 'accepted' ? (over ? v.elapsedMs - targetMs : targetMs - v.elapsedMs) : v.elapsedMs;
  let tone: Tone = 'default';
  let caption = cd ? 'left' : 'elapsed';
  switch (v.phase) {
    case 'untouched':
      tone = 'muted';
      caption = cd ? 'target' : 'stopwatch';
      break;
    case 'opening':
      caption = 'starting…';
      break;
    case 'solving':
      if (over) {
        tone = 'attention';
        caption = S.overTarget;
      }
      break;
    case 'paused':
      tone = over ? 'attention' : 'muted';
      caption = 'paused';
      break;
    case 'deferred':
      tone = 'muted';
      caption = 'deferred';
      break;
    case 'accepted':
      tone = 'ok';
      caption = 'accepted';
      break;
  }
  const ms = Math.max(0, shownMs);
  return {
    seconds: Math.floor(ms / 1000),
    hundredths: Math.floor((ms % 1000) / 10),
    tone,
    caption,
    countdown: cd,
    over,
  };
}

/** The phase circles show while an attempt is under way, also while paused (G-1, AC-12). */
export const inAttempt = (v: CardView) =>
  v.phase === 'opening' || v.phase === 'solving' || v.phase === 'paused';

/** "Watch - Thinking - Concretely - Symbolically" → "Concretely, Symbolically" (prototype). */
export function shortVideoTitle(t: string) {
  const parts = t
    .replace(/^Watch\s*-\s*/i, '')
    .split(/\s*-\s*/)
    .map((x) => x.trim())
    .filter(Boolean);
  return (parts.length > 1 ? parts.slice(1) : parts).join(', ');
}

export function fullVideoTitle(t: string) {
  return t
    .replace(/^Watch\s*-\s*/i, '')
    .replace(/\s*-\s*/g, ' – ')
    .trim();
}

/**
 * The tray tooltip, as the prototype's taskbar pill reads (Explore.tsx): "29:58 · Summation of Four",
 * "1:05 over · …" past the target, "Paused · …", otherwise "N/3 today".
 */
export function trayTooltip(v: CardView | null, atMonoMs?: number): TrayStatus {
  if (!v) return { state: 'idle', tooltip: 'DSA Tracker' };
  const running = v.phase === 'solving' || v.phase === 'opening';
  const sec = Math.floor(v.elapsedMs / 1000);
  const over = v.target != null && sec > v.target;
  if (running) {
    const clock =
      v.target != null
        ? formatDuration(over ? sec - v.target : v.target - sec) + (over ? ' over' : '')
        : formatDuration(sec);
    return {
      state: over ? 'overtime' : 'running',
      tooltip: `${clock} · ${v.problem.name}`,
      ...(atMonoMs != null
        ? {
            live: {
              elapsedMs: v.elapsedMs,
              atMonoMs,
              targetSec: v.target ?? null,
              name: v.problem.name,
            },
          }
        : {}),
    };
  }
  if (v.phase === 'paused') return { state: 'paused', tooltip: M.pausedTip(v.problem.name) };
  return { state: 'idle', tooltip: M.idleTip(v.acceptedToday, v.dailyTarget) };
}

export type MenuKey = 'defer' | 'assist' | 'resources' | 'copy' | 'unaccept' | 'reset' | 'remove';

/** Problem-actions menu items that apply (FR-20, prototype MoreMenu). */
export function menuItems(v: CardView) {
  const active = v.phase !== 'untouched' && v.phase !== 'accepted';
  const items: { k: MenuKey; icon: string; label: string; hint?: string; show: boolean; danger?: boolean }[] =
    [
      {
        k: 'defer',
        icon: 'defer',
        label: S.deferForLater,
        hint: S.sameAsOnAnOpen,
        show: active && v.phase !== 'deferred',
      },
      {
        k: 'assist',
        icon: 'hint',
        label: v.assisted ? S.markAsSolvedIndependently : S.markAsSolvedWithHelp,
        hint: 'Editorial, hint, friend…',
        show: v.phase !== 'untouched',
      },
      {
        k: 'resources',
        icon: 'open',
        label: S.solutionsEditorialLinks,
        hint: S.fromTheSheetRow,
        show: v.problem.resources.length > 0,
      },
      { k: 'copy', icon: 'open', label: S.copyProblemLink, show: !!v.problem.url },
      {
        k: 'unaccept',
        icon: 'undo',
        label: S.markAsNotAccepted,
        hint: S.reopensTheAttemptPaused,
        show: v.phase === 'accepted',
      },
      {
        k: 'reset',
        icon: 'reset',
        label: S.resetThisAttemptSTime,
        show: v.elapsedMs > 0 && v.phase !== 'accepted',
        danger: true,
      },
      { k: 'remove', icon: 'dismiss', label: S.removeFromToday, hint: S.staysInTheSheet, show: !v.extra },
    ];
  return items.filter((i) => i.show);
}
