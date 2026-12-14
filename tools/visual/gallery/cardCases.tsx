/**
 * Actions Card parity cases (P4.6): the prototype's own CardV3 with the approved variants (Explore.tsx)
 * next to the production ActionsCard, both built from one spec. Static moments only (no live timers).
 */
import type { LessonVideo, SolvePhase } from '@dsa/core';
import * as D from '@dsa/design-system';
import { ActionsCard, type CardHandlers, type CardView, type Flash } from '@dsa/ui';
import type { ReactNode } from 'react';
import * as PS from '../../../prototype/src/design-system/primitives/surfaces';
import type { CardModel } from '../../../prototype/src/explore/parts';
import type { Flash as ProtoFlash, Phase } from '../../../prototype/src/explore/useAttemptSim';
import { CardV3 } from '../../../prototype/src/explore/v3';

export type Case = { id: string; title: string; ours: ReactNode; proto: ReactNode; open?: boolean };

const noop = () => {};
const handlers: CardHandlers = {
  onTimer: noop,
  onAccept: noop,
  onVideo: noop,
  onOpenTitle: noop,
  onPrev: noop,
  onNext: noop,
  onReset: noop,
  onPhase: noop,
  onMenu: noop,
  onToggleMode: noop,
  onOpenVideo: noop,
  onMarkWatched: noop,
};

interface Spec {
  name: string;
  code: string;
  judge: string;
  level: 'A' | 'B' | 'C1';
  topic: string | null;
  cfRating: number | null;
  difficulty: number | null;
  kind: 'knowledge' | 'easier' | null;
  videoUrl: string | null;
  phase: Exclude<Phase, 'watched'>;
  elapsed: number;
  target?: number;
  assisted?: boolean;
  verdict?: string;
  attempts?: number;
  ph?: SolvePhase;
  pt?: Record<SolvePhase, number>;
  session: number;
  running?: boolean;
  acceptedToday: number;
  n: number;
  videos?: { title: string; url: string }[];
  pending?: number;
  flash?: { text: string; tone: Flash['tone']; icon: ProtoFlash['icon']; undo?: boolean };
  targetFromSheet?: boolean;
  blind?: boolean;
  /** Our elapsed time when it must differ from `elapsed` (see card-solving-thinking). */
  elapsedMs?: number;
}

const ZERO = { read: 0, think: 0, code: 0, debug: 0 };

function views(s: Spec): { ours: CardView; proto: CardModel; flash: Flash | null; blind: boolean } {
  const videos = s.videos ?? [];
  const pendingN = s.pending ?? videos.length;
  const pending = videos.slice(videos.length - pendingN);
  const lv = (v: { title: string; url: string }, i: number): LessonVideo => ({
    id: `v${i}`,
    title: v.title,
    url: v.url,
  });
  const ours: CardView = {
    index: s.n - 1,
    problem: {
      problemId: s.code,
      name: s.name,
      url: 'https://example.invalid/p',
      judge: s.judge,
      level: s.level,
      topic: s.topic,
      cfRating: s.cfRating,
      difficulty: s.difficulty,
      kind: s.kind,
      videoUrl: s.videoUrl,
      // The prototype always lists the links item; production lists it when the row has links (FR-20).
      resources: [{ label: 'Editorial', url: 'https://example.invalid/e' }],
    },
    phase: s.phase,
    elapsedMs: s.elapsedMs ?? s.elapsed * 1000,
    target: s.target,
    targetSec: s.target ?? 1800,
    targetFromSheet: !!s.targetFromSheet,
    countdown: s.target != null,
    assisted: !!s.assisted,
    verdict: s.verdict ?? null,
    attempts: s.attempts ?? (s.phase === 'untouched' ? 0 : 1),
    solvePhase: s.ph ?? 'read',
    phaseSec: s.pt ?? ZERO,
    sessionMs: s.session * 1000,
    sessionRunning: !!s.running,
    position: { n: s.n, of: 3 },
    canPrev: s.n > 1,
    canNext: s.n < 3,
    acceptedToday: s.acceptedToday,
    dailyTarget: 3,
    watchFirst: videos.map(lv),
    pendingVideos: pending.map((v) => lv(v, videos.indexOf(v))),
  };
  const proto: CardModel = {
    item: {
      kind: 'problem',
      problem: {
        code: s.code,
        name: s.name,
        level: s.level,
        judge: s.judge,
        cfRating: s.cfRating,
        difficulty: s.difficulty,
        tags: s.topic ? [s.topic] : [],
        quality: null,
        role: s.kind === 'knowledge' ? 'knowledge-basic' : s.kind,
        videoUrl: s.videoUrl,
      } as never,
      ...(videos.length ? { watchFirst: videos } : {}),
    },
    cur: {
      phase: s.phase,
      elapsed: s.elapsed,
      attempts: s.attempts ?? (s.phase === 'untouched' ? 0 : 1),
      assisted: !!s.assisted,
      ...(s.verdict ? { verdict: s.verdict } : {}),
      ...(s.phase === 'untouched' ? {} : { ph: s.ph ?? 'read', pt: s.pt ?? ZERO }),
    },
    ...(s.target != null ? { target: s.target } : {}),
    targetFromSheet: !!s.targetFromSheet,
    ...(s.blind ? { blind: true } : {}),
    session: s.session,
    running: !!s.running,
    flash: s.flash
      ? {
          id: 1,
          text: s.flash.text,
          tone: s.flash.tone,
          icon: s.flash.icon,
          ...(s.flash.undo ? { undo: noop } : {}),
        }
      : null,
    position: { n: s.n, of: 3, isLesson: false },
    acceptedToday: s.acceptedToday,
    canPrev: s.n > 1,
    canNext: s.n < 3,
    index: s.n - 1,
    pendingVideos: pending,
    allVideos: videos,
    watchStyle: 'short',
    watchTotal: videos.length,
    onTimer: noop,
    onAccept: noop,
    onVideo: noop,
    onPrev: noop,
    onNext: noop,
    onMenu: noop,
    onResetTimer: noop,
    onPhase: noop,
    onOpenVideo: noop,
    onMarkWatched: noop,
  };
  const flash: Flash | null = s.flash
    ? {
        id: 1,
        text: s.flash.text,
        tone: s.flash.tone,
        icon: s.flash.icon,
        ...(s.flash.undo ? { action: { label: 'Undo', run: noop } } : {}),
      }
    : null;
  return { ours, proto, flash, blind: !!s.blind };
}

function pair(id: string, title: string, s: Spec, open?: boolean): Case {
  const { ours, proto, flash, blind } = views(s);
  return {
    id,
    title,
    ...(open ? { open } : {}),
    ours: (
      <D.Flyout>
        <ActionsCard
          view={ours}
          flash={flash}
          blind={blind}
          handlers={handlers}
          theme={document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'}
          onToggleTheme={noop}
          expanded={false}
          onToggleExpand={noop}
          onOpenSettings={noop}
        />
      </D.Flyout>
    ),
    proto: (
      <PS.Flyout>
        <CardV3
          m={proto}
          place="right"
          nav="outlined"
          sub="hundredths"
          weight="200soft"
          knowTag="inline"
          titleSize="16m"
          phaseUI="bar"
          phaseSize="28"
          theme={document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'}
          onToggleTheme={noop}
          expanded={false}
          onToggleExpand={noop}
          onOpenSettings={noop}
          onToggleMode={noop}
        />
      </PS.Flyout>
    ),
  };
}

const VIDEOS = [
  {
    title: 'Watch - Thinking - Concretely - Symbolically - Pictorially',
    url: 'https://www.youtube.com/watch?v=Tm_Vlkv4mOo',
  },
  { title: 'Watch - Thinking - Problem Constraints', url: 'https://www.youtube.com/watch?v=6Fx8T_NBA7Q' },
  { title: 'Watch - Number Theory - Primes', url: 'https://www.youtube.com/watch?v=VZBfW08ECgA' },
];
const UVA = {
  name: 'Summation of Four',
  code: 'UVA 10168',
  judge: 'UVa',
  level: 'C1',
  topic: 'math',
  cfRating: null,
  difficulty: 4,
  kind: 'knowledge',
  videoUrl: 'https://www.youtube.com/watch?v=BztjeBZmzco',
} as const;
const CF515 = {
  name: 'Drazil and Factorial',
  code: 'CF515-D2-C',
  judge: 'Codeforces',
  level: 'C1',
  topic: 'greedy',
  cfRating: 1400,
  difficulty: 4,
  kind: null,
  videoUrl: 'https://www.youtube.com/watch?v=QEh0ugyYPUw',
} as const;
const CF437 = {
  name: 'The Child and Set',
  code: 'CF437-D2-B',
  judge: 'Codeforces',
  level: 'C1',
  topic: 'greedy',
  cfRating: 1500,
  difficulty: 2.5,
  kind: 'easier',
  videoUrl: null,
} as const;

export const cardCases: Case[] = [
  pair('card-watch', 'Card Â· Ready with watch-first videos (02)', {
    ...UVA,
    phase: 'untouched',
    elapsed: 0,
    target: 1800,
    session: 0,
    acceptedToday: 0,
    n: 1,
    videos: VIDEOS,
    pending: 2,
  }),
  pair('card-ready', 'Card Â· Ready, target (04)', {
    ...CF515,
    phase: 'untouched',
    elapsed: 0,
    target: 1800,
    session: 754,
    acceptedToday: 1,
    n: 2,
  }),
  pair('card-ready-sheet', 'Card Â· Ready, sheet pace, easier tag', {
    ...CF437,
    phase: 'untouched',
    elapsed: 0,
    target: 1200,
    targetFromSheet: true,
    session: 754,
    acceptedToday: 1,
    n: 3,
  }),
  pair('card-paused', 'Card Â· Paused with phases (11)', {
    ...CF515,
    phase: 'paused',
    elapsed: 1094,
    target: 1800,
    ph: 'code',
    pt: { read: 120, think: 400, code: 574, debug: 0 },
    session: 1848,
    acceptedToday: 1,
    n: 2,
  }),
  pair('card-overtime-paused', 'Card Â· Paused past the target, helped', {
    ...CF515,
    phase: 'paused',
    elapsed: 1980,
    target: 1800,
    assisted: true,
    session: 2700,
    acceptedToday: 1,
    n: 2,
  }),
  pair('card-deferred', 'Card Â· Deferred (16)', {
    ...CF515,
    phase: 'deferred',
    elapsed: 300,
    target: 1800,
    session: 1054,
    acceptedToday: 1,
    n: 2,
  }),
  pair('card-accepted', 'Card Â· Accepted with the flash (14)', {
    ...UVA,
    phase: 'accepted',
    elapsed: 1380,
    target: 1800,
    session: 1380,
    acceptedToday: 1,
    n: 1,
    flash: { text: 'Summation of Four accepted Â· 23 min', tone: 'ok', icon: 'check', undo: true },
  }),
  pair('card-stopwatch', 'Card Â· Stopwatch, paused (19)', {
    ...CF437,
    phase: 'paused',
    elapsed: 75,
    session: 829,
    acceptedToday: 2,
    n: 3,
  }),
  pair(
    'card-menu-open',
    'Card Â· Problem actions menu',
    { ...CF515, phase: 'paused', elapsed: 600, target: 1800, session: 900, acceptedToday: 0, n: 2 },
    true,
  ),
  pair('card-opening', 'Card Â· Starting, opening the judge (05)', {
    ...UVA,
    phase: 'opening',
    elapsed: 0,
    target: 1800,
    session: 0,
    running: true,
    acceptedToday: 0,
    n: 1,
  }),
  pair('card-solving-thinking', 'Card Â· Solving, thinking phase (07)', {
    ...UVA,
    phase: 'solving',
    elapsed: 5,
    // Under reduced motion the prototype freezes a running countdown's hundredths at .99 (1 − 0);
    // ours derive from real elapsed time, so 4.01 s shows the same 29:55.99.
    elapsedMs: 4010,
    target: 1800,
    ph: 'think',
    pt: { read: 4, think: 1, code: 0, debug: 0 },
    session: 5,
    running: true,
    acceptedToday: 0,
    n: 1,
  }),
  pair('card-verdict', 'Card Â· Unaccepted verdict, still solving (10)', {
    ...UVA,
    phase: 'solving',
    elapsed: 2405,
    target: 1800,
    verdict: 'Wrong answer on test 4',
    attempts: 2,
    session: 2405,
    running: true,
    acceptedToday: 0,
    n: 1,
  }),
  pair('card-video-help', 'Card Â· Video opened, counted as help (12)', {
    ...UVA,
    phase: 'paused',
    elapsed: 2410,
    target: 1800,
    assisted: true,
    session: 2410,
    acceptedToday: 0,
    n: 1,
    flash: { text: 'Video opened Â· counted as help', tone: 'acc', icon: 'video' },
  }),
  pair('card-reset-flash', 'Card Â· Timer reset flash (18)', {
    ...CF437,
    phase: 'untouched',
    elapsed: 0,
    target: 1200,
    targetFromSheet: true,
    session: 2405,
    acceptedToday: 1,
    n: 3,
    flash: { text: 'Timer reset Â· 1 s removed', tone: 'neutral', icon: 'undo', undo: true },
  }),
  pair('card-blind', 'Card Â· Blind mode, topic hidden (20)', {
    ...CF437,
    phase: 'untouched',
    elapsed: 0,
    target: 1800,
    session: 2405,
    acceptedToday: 1,
    n: 3,
    blind: true,
  }),
  pair('card-long-name', 'Card · Very long problem name (EC-21)', {
    ...CF515,
    name: 'A Very Long Problem Name That Keeps Going Well Past The Width Of The Title Column Here',
    phase: 'paused',
    elapsed: 600,
    target: 1800,
    session: 900,
    acceptedToday: 0,
    n: 2,
  }),
];
