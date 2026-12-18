/**
 * The Actions Card controller: wires the card to the Tracker (core) and PlatformServices.
 * Behaviour follows the prototype's interaction rules (prototype/src/explore/useAttemptSim.ts and
 * Explore.tsx), with real events instead of the simulator:
 *  - ▶ starts (opens the problem from Ready or Deferred), ❚❚ pauses, ▶ resumes (FR-11, FR-12, FR-16)
 *  - ✓ accepts → 650 ms beat → next problem in Ready, not started (FR-13); Undo goes back (FR-14, EC-8)
 *  - ‹ › defer an attempt with time, skip an untouched one (FR-15); ↺ resets (FR-17)
 *  - the video icon opens the video and marks help (FR-19); one 6 s flash with Undo (G-11)
 */
import {
  UNDO_WINDOW_MS,
  initialIndex,
  isExtra,
  localDate,
  plannedNeighbor,
  spokenDuration,
  type Catalog,
  type DomainEvent,
  type JudgeAccept,
  type LessonVideo,
  type PlatformServices,
  type SolvePhase,
  type Stamp,
  type Tracker,
} from '@dsa/core';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { CardHandlers, Flash } from './ActionsCard';
import { usePageVisible } from '../pageVisible';
import { buildCardView, inAttempt, type CardView, type MenuKey } from './view';
import { S, M } from '../strings';

/** Accept beat before the card moves on (AC-3); 0 with reduced motion. */
export const ACCEPT_BEAT_MS = 650;

export interface CardClock {
  /** The best estimate of the backend clock now (Rust owns time; the UI only extrapolates). */
  now(): Stamp;
}

const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const removedText = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return s < 60 ? `${s} s` : spokenDuration(s);
};

export interface ActionsCardController {
  view: CardView | null;
  flash: Flash | null;
  handlers: CardHandlers;
  /** H-17: record a Codeforces acceptance (with the accept beat when it is the card's problem). */
  judgeAccept(a: JudgeAccept): Promise<void>;
  /** H-19: put a problem from the Revision tab on the card (moving away defers a running attempt). */
  revise(problemId: string): Promise<void>;
  /** H-22: open a problem's page from the Problems grid (a failure shows the card's Copy link note). */
  openProblem(url: string, judge: string): Promise<void>;
  /** H-25: put a problem from the Problems grid on the card, apart from today's plan (Ready, not started). */
  solveNow(problemId: string): Promise<void>;
}

export function useActionsCard(opts: {
  tracker: Tracker;
  catalog: Catalog;
  platform: PlatformServices;
  clock: CardClock;
}): ActionsCardController {
  const { tracker, catalog, platform, clock } = opts;

  // Re-render on every tracker change (BR-15).
  const version = useSyncExternalStore(
    useCallback((fn: () => void) => tracker.subscribe(fn), [tracker]),
    () => tracker.version,
  );

  const today = localDate(clock.now().wall);
  const [index, setIndex] = useState(() => tracker.openingIndex(today));
  const [flash, setFlash] = useState<Flash | null>(null);
  const flashId = useRef(0);
  const flashTimer = useRef<number | undefined>(undefined);
  const advanceTimer = useRef<number | undefined>(undefined);
  const [frame, setFrame] = useState(0);
  /** H-25: the planned problem an extra was chosen from; "Today" goes back to it. */
  const returnTo = useRef<number | null>(null);

  // H-25: at the day change the plan is new; an extra still running keeps the card.
  const [planDay, setPlanDay] = useState(today);
  if (planDay !== today && tracker.plan(today).length > 0) {
    setPlanDay(today);
    const at = tracker.openingIndex(today);
    if (isExtra(tracker.plan(today)[at]!)) setIndex(at);
  }

  const now = clock.now();
  // `version` and `frame` only drive re-rendering; the view is rebuilt from the tracker each time.
  void version;
  void frame;
  const view = buildCardView(tracker, catalog, now, index);
  const running = view ? view.phase === 'solving' || view.phase === 'opening' : false;

  // Animation frames while running (the hundredths); one tick a second otherwise for session time.
  // Nothing while the flyout is hidden (NFR-4): the next show re-renders from the tracker.
  const visible = usePageVisible();
  useEffect(() => {
    if (!visible) return;
    if (running && !reducedMotion()) {
      let raf = 0;
      const loop = () => {
        setFrame((f) => f + 1);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(raf);
    }
    const t = window.setInterval(() => setFrame((f) => f + 1), 1000);
    return () => window.clearInterval(t);
  }, [running, visible]);

  // Session end checks and the like (G-12): once a second.
  useEffect(() => {
    const t = window.setInterval(() => void tracker.tick(), 1000);
    return () => window.clearInterval(t);
  }, [tracker]);

  useEffect(
    () => () => {
      window.clearTimeout(flashTimer.current);
      window.clearTimeout(advanceTimer.current);
    },
    [],
  );

  const showFlash = useCallback((f: Omit<Flash, 'id'>) => {
    window.clearTimeout(flashTimer.current);
    const id = ++flashId.current;
    setFlash({ ...f, id });
    flashTimer.current = window.setTimeout(() => setFlash((x) => (x?.id === id ? null : x)), UNDO_WINDOW_MS);
  }, []);
  const clearFlash = useCallback(() => {
    window.clearTimeout(flashTimer.current);
    setFlash(null);
  }, []);

  const { handlers, judgeAccept, revise, openProblem, solveNow } = useMemo(() => {
    const cur = () => buildCardView(tracker, catalog, clock.now(), index);
    const plan = () => tracker.plan(localDate(clock.now().wall));
    /** H-25: where the card goes from an extra: the planned problem it was chosen from. */
    const planIndex = () => {
      const p = plan();
      const r = returnTo.current;
      return r !== null && p[r] && !isExtra(p[r]) ? r : initialIndex(p, tracker.status);
    };
    /** The card's next problem: the plan's next one, or back to the plan from an extra; null at the end. */
    const nextOf = (v: CardView) => {
      if (!v.extra) return plannedNeighbor(plan(), v.index, 1);
      const to = planIndex();
      return to === v.index || isExtra(plan()[to]!) ? null : to;
    };
    /**
     * The accept beat for the card's problem (FR-13): flash with Undo, then the next problem in
     * Ready. `viaJudge`: a Codeforces AC did it (H-17).
     */
    const acceptCurrent = async (v: CardView, accept: () => Promise<DomainEvent>, viaJudge: boolean) => {
      const from = v.index;
      const next = nextOf(v);
      const hasNext = next !== null || !!v.extra;
      const e = await accept();
      const time = spokenDuration(Math.floor(v.elapsedMs / 1000));
      showFlash({
        text: viaJudge
          ? hasNext
            ? M.acceptedOnCodeforces(v.problem.name, time)
            : M.acceptedOnCodeforcesLast(time)
          : hasNext
            ? M.acceptedIn(v.problem.name, time)
            : M.acceptedLast(time),

        tone: 'ok',
        icon: 'check',
        action: {
          label: 'Undo',
          run: () => {
            window.clearTimeout(advanceTimer.current);
            void tracker.undo(e.seq);
            setIndex(from);
            clearFlash();
          },
        },
      });
      // Auto-advance after the beat: the next problem in Ready, its timer NOT started (BR-6).
      if (next !== null) {
        window.clearTimeout(advanceTimer.current);
        advanceTimer.current = window.setTimeout(
          () => setIndex((i) => (i === from ? next : i)),
          reducedMotion() ? 0 : ACCEPT_BEAT_MS,
        );
      }
    };

    /** `problem`: the problem itself, after which the flyout comes back into view (H-11). */
    const open = async (url: string | null, judge: string, problem = false) => {
      if (!url) return;
      const r = await platform.openUrl(url, problem ? { returnToFlyout: true } : undefined);
      if (!r.ok) {
        // EC-1: tracking stays started; a quiet error with "Copy link", no retry loop.
        // OPEN: EC-1 wording is [RECOMMENDED]; this copy is a neutral placeholder.
        showFlash({
          text: M.couldNotOpen(judge),
          tone: 'attention',
          icon: 'warning',
          action: { label: S.copyLink, run: () => void platform.copyText(url) },
        });
      }
    };

    const leaveWithFlash = async (v: CardView, from: number) => {
      const e = await tracker.leave(v.problem.problemId);
      showFlash({
        text: M.deferredKept(v.problem.name, spokenDuration(Math.floor(v.elapsedMs / 1000))),
        tone: 'neutral',
        icon: 'defer',
        action: {
          label: 'Undo',
          run: () => {
            void tracker.undo(e.seq);
            setIndex(from);
            clearFlash();
          },
        },
      });
    };

    /** H-25: leaving for an extra, or from one, pauses a running timer (it is not deferred). */
    const park = async (v: CardView) => {
      if (v.phase !== 'opening' && v.phase !== 'solving') return clearFlash();
      await tracker.toggle(v.problem.problemId);
      showFlash({
        text: M.pausedKept(v.problem.name, spokenDuration(Math.floor(v.elapsedMs / 1000))),
        tone: 'neutral',
        icon: 'pause',
      });
    };

    const goTo = (to: number) => {
      window.clearTimeout(advanceTimer.current);
      setIndex(to);
    };

    const backToPlan = async () => {
      const v = cur();
      const to = v && nextOf(v);
      if (!v?.extra || to === null) return;
      await park(v);
      goTo(to);
    };

    const solveNow = async (problemId: string) => {
      const v = cur();
      const to = await tracker.solveNow(localDate(clock.now().wall), problemId);
      if (v) {
        if (to === v.index) return;
        if (!v.extra) returnTo.current = v.index;
        await park(v);
      }
      goTo(to);
    };

    const move = async (to: number | null) => {
      const v = cur();
      if (!v || to === null || to === v.index) return;
      const from = v.index;
      if (v.extra) {
        await park(v);
      } else if (v.phase === 'opening' || v.phase === 'solving' || v.phase === 'paused') {
        await leaveWithFlash(v, from);
      } else if (v.phase === 'untouched' && to > from) {
        showFlash({
          text: M.skipped(v.problem.name),
          tone: 'neutral',
          icon: 'forward',
          action: {
            label: 'Undo',
            run: () => {
              setIndex(from);
              clearFlash();
            },
          },
        });
      } else {
        clearFlash();
      }
      goTo(to);
    };

    const reset = async () => {
      const v = cur();
      if (!v || v.phase === 'untouched' || v.phase === 'accepted') return;
      const from = v.index;
      const e = await tracker.reset(v.problem.problemId);
      showFlash({
        text: M.timerReset(removedText(v.elapsedMs)),
        tone: 'neutral',
        icon: 'undo',
        action: {
          label: 'Undo',
          run: () => {
            void tracker.undo(e.seq);
            setIndex(from);
            clearFlash();
          },
        },
      });
    };

    const handlers: CardHandlers = {
      onTimer: () => {
        void (async () => {
          const v = cur();
          if (!v) return;
          clearFlash();
          const opening = v.phase === 'untouched' || v.phase === 'deferred';
          await tracker.toggle(v.problem.problemId);
          if (opening) await open(v.problem.url, v.problem.judge, true);
        })();
      },
      onAccept: () => {
        void (async () => {
          const v = cur();
          if (!v) return;
          if (v.phase === 'accepted') {
            // ✓ again: the same undo inside the window, else "not accepted" (G-2, FR-14) → Paused.
            window.clearTimeout(advanceTimer.current);
            await tracker.accept(v.problem.problemId);
            clearFlash();
            return;
          }
          await acceptCurrent(v, () => tracker.accept(v.problem.problemId), false);
        })();
      },
      onVideo: () => {
        void (async () => {
          const v = cur();
          if (!v?.problem.videoUrl) return;
          await open(v.problem.videoUrl, S.theVideo);
          if (v.assisted) return;
          const e = await tracker.markHelp(v.problem.problemId);
          showFlash({
            text: S.videoOpenedCountedAsHelp,
            tone: 'acc',
            icon: 'video',
            action: {
              label: 'Undo',
              run: () => {
                void tracker.undo(e.seq);
                clearFlash();
              },
            },
          });
        })();
      },
      onOpenTitle: () => {
        const v = cur();
        if (v) void open(v.problem.url, v.problem.judge, true); // never changes timing (FR-18)
      },
      onPrev: () => void move(plannedNeighbor(plan(), cur()?.index ?? 0, -1)),
      onNext: () => void move(plannedNeighbor(plan(), cur()?.index ?? 0, 1)),
      onBackToPlan: () => void backToPlan(),
      onReset: () => void reset(),
      onPhase: (p: SolvePhase) => {
        const v = cur();
        if (!v || !inAttempt(v) || v.solvePhase === p) return;
        void tracker.setPhase(v.problem.problemId, p);
      },
      onMenu: (k: MenuKey) => {
        void (async () => {
          const v = cur();
          if (!v) return;
          const id = v.problem.problemId;
          switch (k) {
            case 'defer': {
              await leaveWithFlash(v, v.index);
              const next = nextOf(v);
              if (next !== null) setIndex(next);
              break;
            }
            case 'assist':
              if (v.assisted) await tracker.markIndependent(id);
              else await tracker.markHelp(id);
              break;
            case 'resources':
              // OPEN: how the sheet row's solution/editorial links are presented is not designed;
              // neutral placeholder: open the first one.
              if (v.problem.resources[0]) await open(v.problem.resources[0].url, S.theLink);
              break;
            case 'copy':
              if (v.problem.url) await platform.copyText(v.problem.url);
              break;
            case 'unaccept':
              window.clearTimeout(advanceTimer.current);
              await tracker.unaccept(id);
              clearFlash();
              break;
            case 'reset':
              await reset();
              break;
            case 'remove': {
              // OPEN: OQ-8 ("Remove from today" semantics); G-10: removes the plan item only.
              await tracker.removeFromToday(localDate(clock.now().wall), id);
              const p = plan();
              setIndex((i) => plannedNeighbor(p, i - 1, 1) ?? plannedNeighbor(p, i, -1) ?? 0);
              break;
            }
          }
        })();
      },
      onToggleMode: () => {
        const v = cur();
        if (!v || v.phase === 'accepted') return; // EC-17
        const s = tracker.settings.session;
        // Display only: recorded time never changes (BR-9).
        void tracker.updateSettings('session', {
          ...s,
          clock: s.clock === 'countdown' ? 'stopwatch' : 'countdown',
        });
      },
      onOpenVideo: (vd: LessonVideo) => void open(vd.url, S.theVideo),
      onMarkWatched: (vd: LessonVideo) => void tracker.setWatched(vd.id, true),
    };

    /** H-17: an accepted submission from Codeforces; the card's own problem gets the accept beat. */
    const judgeAccept = async (a: JudgeAccept) => {
      const accept = () => tracker.acceptFromJudge(a.problemId, { judge: 'codeforces', ...a });
      const v = cur();
      if (v && v.problem.problemId === a.problemId && v.phase !== 'accepted') {
        clearFlash();
        await acceptCurrent(v, accept, true);
      } else await accept();
    };

    const revise = async (problemId: string) => {
      const to = await tracker.revise(localDate(clock.now().wall), problemId);
      await move(to);
    };

    const openProblem = (url: string, judge: string) => open(url, judge, true);

    return { handlers, judgeAccept, revise, openProblem, solveNow };
  }, [tracker, catalog, clock, platform, index, showFlash, clearFlash]);

  // Keys 1–4 pick the solving phase; ignored outside an attempt and in text fields / Selects (EC-20).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (
        t instanceof HTMLElement &&
        (t instanceof HTMLInputElement ||
          t instanceof HTMLTextAreaElement ||
          t.isContentEditable ||
          t.closest('[role="listbox"],[role="combobox"]'))
      )
        return;
      const ph = ({ '1': 'read', '2': 'think', '3': 'code', '4': 'debug' } as const)[
        e.key as '1' | '2' | '3' | '4'
      ];
      if (ph) handlers.onPhase(ph);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handlers]);

  return { view, flash, handlers, judgeAccept, revise, openProblem, solveNow };
}
