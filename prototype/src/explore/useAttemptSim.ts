import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProblemPreview } from '../data/sample';
import { spokenDuration } from '../design-system';

/**
 * In-memory attempt simulator for the Actions Card explorations.
 * It models the shared interaction rules that every structural option uses.
 * It is not the production state machine.
 */

export type ItemKind = 'problem' | 'lesson';
export interface SheetVideo { title: string; url: string }
export interface SeqItem {
  kind: ItemKind;
  problem: ProblemPreview;
  lessonTitle?: string;
  /** "Watch –" videos the sheet places right before this problem. */
  watchFirst?: SheetVideo[];
}

export type Phase = 'untouched' | 'opening' | 'solving' | 'paused' | 'deferred' | 'accepted' | 'watched';

export interface ItemState {
  phase: Phase;
  elapsed: number;
  attempts: number;
  assisted: boolean;
  verdict?: string;
  /** Solving phase the user says they're in (manual), and seconds spent in each. */
  ph?: SolvePhase;
  pt?: Record<SolvePhase, number>;
}

export type SolvePhase = 'read' | 'think' | 'code' | 'debug';
const ZERO_PT: Record<SolvePhase, number> = { read: 0, think: 0, code: 0, debug: 0 };

export interface Flash {
  id: number;
  text: string;
  tone: 'neutral' | 'acc' | 'ok' | 'attention';
  icon: 'defer' | 'forward' | 'video' | 'check' | 'undo' | 'lesson';
  undo?: () => void;
}

/** The sheet's own pacing (FAQ tab): average minutes per problem by difficulty. */
export function sheetTargetSeconds(difficulty: number | null): number | undefined {
  if (difficulty == null) return undefined;
  const m = difficulty <= 2.5 ? 20 : difficulty <= 3.5 ? 30 : difficulty <= 4.5 ? 40 : difficulty <= 5.25 ? 60 : difficulty <= 5.75 ? 75 : 90;
  return m * 60;
}

export interface LogEntry { t: string; text: string }

export function useAttemptSim(seq: SeqItem[], opts: { countdown: boolean; startIndex?: number; speed?: number; problemMinutes?: number; sheetPacing?: boolean }) {
  const [index, setIndex] = useState(opts.startIndex ?? 1);
  const [items, setItems] = useState<ItemState[]>(() => seq.map(() => ({ phase: 'untouched', elapsed: 0, attempts: 0, assisted: false })));
  const [session, setSession] = useState(0);
  const [flash, setFlash] = useState<Flash | null>(null);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [watched, setWatched] = useState<string[]>([]);
  const flashTimer = useRef<number>();
  const flashId = useRef(0);
  const advanceTimer = useRef<number>();

  const cur = items[index];
  const item = seq[index];
  const running = cur.phase === 'solving' || cur.phase === 'opening';

  const record = useCallback((text: string) => {
    const d = new Date();
    const t = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    setLog((l) => [{ t, text }, ...l].slice(0, 8));
  }, []);

  const showFlash = useCallback((f: Omit<Flash, 'id'>) => {
    window.clearTimeout(flashTimer.current);
    const id = ++flashId.current;
    setFlash({ ...f, id });
    flashTimer.current = window.setTimeout(() => setFlash((x) => (x?.id === id ? null : x)), 6000);
  }, []);

  const patch = useCallback((i: number, p: Partial<ItemState>) => setItems((arr) => arr.map((it, k) => (k === i ? { ...it, ...p } : it))), []);

  // tick
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => {
      const step = opts.speed ?? 1;
      setItems((arr) => arr.map((it, k) => {
        if (k !== index) return it;
        const ph = it.ph ?? 'read';
        const pt = { ...(it.pt ?? ZERO_PT) };
        pt[ph] += step;
        return { ...it, elapsed: it.elapsed + step, pt };
      }));
      setSession((s) => s + step);
    }, 1000);
    return () => window.clearInterval(t);
  }, [running, index, opts.speed]);

  // opening → solving after a short confirmation window
  useEffect(() => {
    if (cur.phase !== 'opening') return;
    const t = window.setTimeout(() => patch(index, { phase: 'solving' }), 1600);
    return () => window.clearTimeout(t);
  }, [cur.phase, index, patch]);

  const target = item.kind === 'problem' && opts.countdown
    ? (opts.sheetPacing ? sheetTargetSeconds(item.problem.difficulty) : (opts.problemMinutes ?? 30) * 60)
    : undefined;

  /* ---------------- actions ---------------- */

  const onTimer = useCallback(() => {
    setFlash(null);
    if (item.kind === 'lesson') {
      record(`Opened lesson “${item.lessonTitle}”`);
      showFlash({ text: 'Lesson opened in browser', tone: 'acc', icon: 'lesson' });
      return;
    }
    if (cur.phase === 'untouched' || cur.phase === 'deferred') {
      patch(index, { phase: 'opening', attempts: cur.attempts + (cur.phase === 'untouched' ? 1 : 0), ph: cur.ph ?? 'read', pt: cur.pt ?? { ...ZERO_PT } });
      record(cur.phase === 'deferred' ? `Resumed ${item.problem.code}` : `Started ${item.problem.code} · opened ${item.problem.judge}`);
    } else if (cur.phase === 'solving' || cur.phase === 'opening') {
      patch(index, { phase: 'paused' });
      record(`Paused at ${spokenDuration(cur.elapsed)}`);
    } else if (cur.phase === 'paused') {
      patch(index, { phase: 'solving' });
      record('Resumed');
    }
  }, [item, cur, index, patch, record, showFlash]);

  const onAccept = useCallback(() => {
    if (item.kind === 'lesson') {
      const watched = cur.phase === 'watched';
      patch(index, { phase: watched ? 'untouched' : 'watched' });
      record(watched ? 'Lesson un-marked' : 'Lesson marked watched');
      return;
    }
    if (cur.phase === 'accepted') {
      patch(index, { phase: 'paused' });
      record('Acceptance undone · attempt paused');
      setFlash(null);
      return;
    }
    const prev = cur.phase;
    const from = index;
    const hasNext = from < seq.length - 1;
    patch(from, { phase: 'accepted', verdict: undefined });
    record(`Accepted ${item.problem.code} · ${spokenDuration(cur.elapsed)}${cur.assisted ? ' · assisted' : ''}`);
    showFlash({
      text: hasNext ? `${item.problem.name} accepted · ${spokenDuration(cur.elapsed)}` : `Accepted · ${spokenDuration(cur.elapsed)} · last problem today`,
      tone: 'ok', icon: 'check',
      undo: () => {
        window.clearTimeout(advanceTimer.current);
        setIndex(from);
        patch(from, { phase: prev === 'untouched' ? 'untouched' : 'paused' });
        record('Acceptance undone · back to the problem, paused');
        setFlash(null);
      },
    });
    // Auto-advance: after a short beat (so the ✓ fill is seen), show the next problem — Ready, timer NOT started.
    if (hasNext) {
      window.clearTimeout(advanceTimer.current);
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      advanceTimer.current = window.setTimeout(() => {
        setIndex((i) => (i === from ? from + 1 : i));
        record(`Moved to next problem (ready, not started)`);
      }, reduce ? 0 : 650);
    }
  }, [item, cur, index, seq.length, patch, record, showFlash]);

  const move = useCallback((dir: number, absolute?: number) => {
    const to = absolute ?? index + dir;
    if (to < 0 || to >= seq.length || to === index) return;
    const from = index;
    const was = cur;
    // Leaving an unfinished problem: keep the effort, no dialog.
    if (item.kind === 'problem' && was.phase !== 'accepted' && was.phase !== 'untouched') {
      patch(from, { phase: 'deferred' });
      record(`Deferred ${item.problem.code} · ${spokenDuration(was.elapsed)} kept`);
      showFlash({
        text: `${item.problem.name} deferred · ${spokenDuration(was.elapsed)} kept`, tone: 'neutral', icon: 'defer',
        undo: () => { setIndex(from); patch(from, { phase: 'solving' }); record('Defer undone · resumed'); setFlash(null); },
      });
    } else if (item.kind === 'problem' && was.phase === 'untouched' && to > from) {
      record(`Skipped ${item.problem.code} · nothing recorded`);
      showFlash({ text: `Skipped ${item.problem.name}`, tone: 'neutral', icon: 'forward', undo: () => { setIndex(from); setFlash(null); } });
    } else {
      setFlash(null);
    }
    setIndex(to);
  }, [index, seq.length, cur, item, patch, record, showFlash]);

  const onVideo = useCallback(() => {
    if (item.kind === 'lesson') { onTimer(); return; }
    if (!item.problem.videoUrl) return;
    const already = cur.assisted;
    patch(index, { assisted: true });
    record(`Opened video solution${already ? '' : ' · attempt marked assisted'}`);
    if (!already) showFlash({ text: 'Video opened · counted as help', tone: 'acc', icon: 'video', undo: () => { patch(index, { assisted: false }); record('Assistance mark removed'); setFlash(null); } });
  }, [item, cur, index, patch, record, showFlash, onTimer]);

  const toggleAssist = useCallback(() => {
    patch(index, { assisted: !cur.assisted });
    record(cur.assisted ? 'Marked as solved independently' : 'Marked as solved with help (outside the app)');
  }, [index, cur.assisted, patch, record]);

  const logOnly = useCallback((text: string) => record(text), [record]);

  /** Undo an accidental start: back to Ready, time removed from the attempt and the session. */
  const resetTimer = useCallback(() => {
    if (item.kind !== 'problem' || cur.phase === 'untouched' || cur.phase === 'accepted') return;
    const prev = { ...cur };
    const from = index;
    patch(from, { phase: 'untouched', elapsed: 0, verdict: undefined, ph: undefined, pt: undefined, attempts: Math.max(0, cur.attempts - (cur.elapsed < 120 ? 1 : 0)) });
    setSession((s) => Math.max(0, s - prev.elapsed));
    record(`Timer reset on ${item.problem.code} · ${prev.elapsed < 60 ? `${prev.elapsed} s` : spokenDuration(prev.elapsed)} removed`);
    showFlash({
      text: `Timer reset · ${prev.elapsed < 60 ? `${prev.elapsed} s` : spokenDuration(prev.elapsed)} removed`, tone: 'neutral', icon: 'undo',
      undo: () => { patch(from, { ...prev, phase: prev.phase === 'opening' ? 'solving' : prev.phase }); setSession((s) => s + prev.elapsed); record('Timer reset undone'); setFlash(null); },
    });
  }, [item, cur, index, patch, record, showFlash]);

  const setPhase = useCallback((ph: SolvePhase) => {
    if (cur.phase === 'untouched' || cur.phase === 'accepted' || cur.ph === ph) return;
    patch(index, { ph });
    record(`Phase → ${({ read: 'Reading', think: 'Thinking', code: 'Coding', debug: 'Debugging' } as const)[ph]}`);
  }, [cur.phase, cur.ph, index, patch, record]);

  const addTime = useCallback((sec: number) => {
    const pt = { ...(cur.pt ?? ZERO_PT) };
    if (cur.ph) pt[cur.ph] = Math.max(0, pt[cur.ph] + sec);
    patch(index, { elapsed: Math.max(0, cur.elapsed + sec), pt });
    setSession((s) => Math.max(0, s + sec));
  }, [index, cur.elapsed, patch]);

  const simulateVerdict = useCallback(() => {
    if (item.kind !== 'problem' || cur.phase === 'untouched' || cur.phase === 'accepted') return;
    patch(index, { verdict: 'Wrong answer on test 4' });
    record('Codeforces sync: WA on test 4 (attempt continues)');
  }, [item, cur.phase, index, patch, record]);

  const pendingVideos = (item.watchFirst ?? []).filter((v) => !watched.includes(v.url));
  const openVideo = useCallback((v: SheetVideo) => record(`Opened sheet video “${v.title}”`), [record]);
  const markWatched = useCallback((v: SheetVideo) => {
    setWatched((w) => (w.includes(v.url) ? w : [...w, v.url]));
    record(`Marked watched: “${v.title}”`);
  }, [record]);

  const reset = useCallback(() => {
    setWatched([]);
    setItems(seq.map(() => ({ phase: 'untouched', elapsed: 0, attempts: 0, assisted: false })));
    setIndex(opts.startIndex ?? 1); setSession(0); setFlash(null); setLog([]);
  }, [seq, opts.startIndex]);

  const problemIdx = seq.map((s, i) => (s.kind === 'problem' ? i : -1)).filter((i) => i >= 0);
  const acceptedToday = problemIdx.filter((i) => items[i].phase === 'accepted').length;
  const position = { n: problemIdx.indexOf(index) + 1, of: problemIdx.length, isLesson: item.kind === 'lesson' };

  return {
    index, item, cur, items, session, running, target, flash, log, acceptedToday, position,
    canPrev: index > 0, canNext: index < seq.length - 1,
    onTimer, onAccept, onVideo, onPrev: () => move(-1), onNext: () => move(1), goTo: (i: number) => move(0, i),
    itemStates: items.map((it) => it.phase), problemNames: seq.map((s) => s.problem.name),
    addTime, simulateVerdict, reset, toggleAssist, logOnly, resetTimer, setPhase,
    pendingVideos, watchTotal: item.watchFirst?.length ?? 0, openVideo, markWatched, clearFlash: () => setFlash(null),
  };
}

export type Sim = ReturnType<typeof useAttemptSim>;
