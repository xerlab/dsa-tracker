/**
 * Tracker: the domain service the UI talks to. It validates each command against the state machine,
 * appends events through the DomainStore (which stamps them), and keeps sessions, today's plan, the
 * single Undo window (G-11) and listeners (BR-15: one source of progress data) up to date.
 */
import type { Catalog } from '../catalog/model';
import {
  applyEvent,
  canApply,
  canUndo,
  countedIntervals,
  initialAttempt,
  isRunning,
  type AttemptState,
} from './attempt';
import { buildLedger, currentAttempt, type Ledger } from './ledger';
import { buildPlan, initialIndex, isExtra, removeFromPlan, type PlanItem } from './plan';
import { statusIndex, type Challenge, type StatusIndex } from './progress';
import { openSession, sessionAccepted, sessionEnded, sessionMs, sessionOutlivedItsDay } from './session';
import { mergeSettings, targetFor, type Settings, type SettingsKey } from './settings';
import type { DomainStore } from './store';
import { intervalMs, localDate, splitByDay } from './time';
import type { Attempt, DomainEvent, EventType, Session, SolvePhase, Stamp } from './types';

/** G-11: one 6-second Undo flash for every undoable event. */
export const UNDO_WINDOW_MS = 6000;

export type UndoKind = 'accept' | 'leave' | 'reset' | 'help_marked';

export interface Undoable {
  kind: UndoKind;
  seq: number;
  attemptId: string;
  problemId: string;
  at: Stamp;
}

export class GuardError extends Error {}

type Listener = () => void;

export class Tracker {
  private attempts: Attempt[];
  private events: DomainEvent[];
  private sessionsList: Session[];
  private settingsValue: Settings;
  private plans: Record<string, PlanItem[]>;
  private watchedSet: Set<string>;
  private challengeList: Challenge[];
  private ledgerCache: Ledger | null = null;
  private statusCache: StatusIndex | null = null;
  private undoable: Undoable | null = null;
  private listeners = new Set<Listener>();
  private sessionEndedListeners = new Set<(s: Session) => void>();
  /** Latest stamp seen from the store. */
  lastNow: Stamp;

  private constructor(
    private store: DomainStore,
    readonly catalog: Catalog,
    snap: Awaited<ReturnType<DomainStore['load']>>,
  ) {
    this.attempts = snap.attempts;
    this.events = snap.events;
    this.sessionsList = snap.sessions;
    this.settingsValue = mergeSettings(snap.settings);
    this.plans = snap.plans;
    this.watchedSet = new Set(snap.watched);
    this.challengeList = snap.challenges;
    this.lastNow = snap.now;
  }

  /**
   * Re-reads everything from the store after the backend changed it on its own (a pause when the
   * machine slept, G-12). The Undo window closes: the event it offered may no longer be the latest.
   */
  async reload(): Promise<void> {
    const snap = await this.store.load();
    this.attempts = snap.attempts;
    this.events = snap.events;
    this.sessionsList = snap.sessions;
    this.settingsValue = mergeSettings(snap.settings);
    this.plans = snap.plans;
    this.watchedSet = new Set(snap.watched);
    this.challengeList = snap.challenges;
    this.lastNow = snap.now;
    this.ledgerCache = null;
    this.statusCache = null;
    this.undoable = null;
    this.changed();
  }

  static async open(store: DomainStore, catalog: Catalog): Promise<Tracker> {
    const t = new Tracker(store, catalog, await store.load());
    await t.ensurePlan(localDate(t.lastNow.wall));
    return t;
  }

  /* ------------------------------ reading ------------------------------ */

  get ledger(): Ledger {
    return (this.ledgerCache ??= buildLedger(this.attempts, this.events));
  }
  get status(): StatusIndex {
    return (this.statusCache ??= statusIndex(this.catalog, this.ledger));
  }
  get settings(): Settings {
    return this.settingsValue;
  }
  get sessions(): readonly Session[] {
    return this.sessionsList;
  }
  get challenges(): readonly Challenge[] {
    return this.challengeList;
  }
  get log(): readonly DomainEvent[] {
    return this.events;
  }
  plan(date: string): readonly PlanItem[] {
    return this.plans[date] ?? [];
  }
  watched(videoId: string): boolean {
    return this.watchedSet.has(videoId);
  }
  /** The attempt the card works on; none while a revision is due and not begun (H-19). */
  attemptOf(problemId: string): { attempt: Attempt; state: AttemptState } | undefined {
    if (this.revisionDue(problemId)) return undefined;
    return currentAttempt(this.ledger.byProblem.get(problemId));
  }
  /**
   * H-19: the problem was chosen for revision today, it is solved, and no revision attempt has begun:
   * the card shows it in Ready and the next start (or ✓) opens a new revision attempt. A revision
   * finished on an earlier day is over: choosing the problem again begins another.
   */
  revisionDue(problemId: string): boolean {
    const date = localDate(this.lastNow.wall);
    const item = this.plan(date).find((x) => x.problemId === problemId);
    if (item?.origin !== 'revision' && item?.origin !== 'extra-revision') return false;
    const latest = currentAttempt(this.ledger.byProblem.get(problemId));
    if (!latest || !this.status.done(problemId)) return false;
    const { revision, acceptedAt } = latest.state;
    return !revision || (!!acceptedAt && localDate(acceptedAt.wall) !== date);
  }
  /** H-25: the problem is an extra today (chosen with "Solve now", outside the plan). */
  isExtraToday(problemId: string): boolean {
    return this.plan(localDate(this.lastNow.wall)).some((x) => x.problemId === problemId && isExtra(x));
  }
  /** H-25: extras first accepted on `date`; they are left out of the daily target. */
  extrasAccepted(date: string): number {
    return this.plan(date).filter((x) => isExtra(x) && this.status.firstAccepted(x.problemId) === date)
      .length;
  }
  /** H-25: running ms spent on `date`'s extras that day (kept apart from the session's time). */
  extraMs(date: string, now: Stamp | null): number {
    let ms = 0;
    for (const x of this.plan(date))
      if (isExtra(x))
        for (const { state } of this.ledger.byProblem.get(x.problemId)?.attempts ?? [])
          for (const iv of countedIntervals(state, now))
            for (const part of splitByDay(iv.from.wall, iv.ms)) if (part.date === date) ms += part.ms;
    return ms;
  }
  /** Where the card opens: the extra being timed last, if any (H-25), else the plan's first open item. */
  openingIndex(date: string): number {
    const plan = this.plan(date);
    const timed = this.timedAttempt()?.problemId;
    const at = plan.findIndex((x) => isExtra(x) && x.problemId === timed);
    return at >= 0 ? at : initialIndex(plan, this.status);
  }
  /** The attempt running now, if any (only one runs at a time). */
  running(): { attempt: Attempt; state: AttemptState } | undefined {
    for (const x of this.ledger.attempts.values()) if (isRunning(x.state)) return x;
    return undefined;
  }
  currentSession(): Session | null {
    return openSession(this.sessionsList);
  }
  sessionRunningMs(now: Stamp | null): number {
    const s = this.currentSession();
    return s ? sessionMs(this.ledger, s.id, now) : 0;
  }
  /** The active Undo, if still within its window at `now`. */
  activeUndo(now: Stamp): Undoable | null {
    const u = this.undoable;
    if (!u || u.at.bootId !== now.bootId || intervalMs(u.at, now) > UNDO_WINDOW_MS) return null;
    return u;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  onSessionEnded(fn: (s: Session) => void): () => void {
    this.sessionEndedListeners.add(fn);
    return () => this.sessionEndedListeners.delete(fn);
  }

  /* ------------------------------ commands ----------------------------- */

  /** ▶ in the ring: start from Ready/Deferred, pause while running, resume while paused (FR-11, FR-12, FR-16). */
  async toggle(problemId: string): Promise<DomainEvent> {
    const cur = this.attemptOf(problemId);
    const phase = cur && !this.isFresh(cur.state) ? cur.state.phase : 'ready';
    if (phase === 'running') return this.emit(problemId, 'pause', { reason: 'user' });
    if (phase === 'accepted') throw new GuardError(`toggle not allowed while ${phase}`);
    // Only one timer runs at a time.
    const other = this.running();
    if (other) await this.emit(other.attempt.problemId, 'pause', { reason: 'user' });
    return this.emit(problemId, phase === 'paused' ? 'resume' : 'start');
  }

  /** ✓ (FR-13); clicking the filled ✓ again undoes the acceptance (FR-14, G-2). */
  async accept(problemId: string): Promise<DomainEvent> {
    const cur = this.attemptOf(problemId);
    if (cur?.state.phase === 'accepted') {
      const u = this.activeUndo(await this.refreshNow());
      if (u && u.kind === 'accept' && u.attemptId === cur.attempt.id) return this.undo(u.seq);
      return this.emit(problemId, 'unaccept');
    }
    return this.emit(problemId, 'accept');
  }

  /**
   * H-17: a judge reported an accepted submission. Accepts the problem's attempt (the running one
   * stops) or a new one, dated at the submission. Old acceptances start no practice session.
   */
  acceptFromJudge(problemId: string, a: { judge: string; submissionId: number; submittedAt: string }) {
    return this.emit(
      problemId,
      'accept',
      { via: a.judge, submissionId: a.submissionId, submittedAt: a.submittedAt },
      // Only an acceptance of the problem being timed replaces the card's Undo (H-17).
      { session: this.isTiming(problemId), undoable: this.isTiming(problemId) },
    );
  }

  /**
   * H-20: a judge rejected a submission on the problem being timed; it joins the card's try trail.
   * Recorded only while the problem is running or paused.
   */
  async verdictFromJudge(
    problemId: string,
    v: { judge: string; submissionId: number; submittedAt: string; verdict: string; test: number | null },
  ): Promise<DomainEvent | null> {
    if (!this.isTiming(problemId)) return null;
    return this.emit(problemId, 'verdict', {
      via: v.judge,
      submissionId: v.submissionId,
      submittedAt: v.submittedAt,
      verdict: v.verdict,
      test: v.test,
    });
  }

  /**
   * H-17, H-20: submissions already recorded (acceptances, undone ones too, so an Undo sticks; and
   * verdicts).
   */
  judgeSubmissionIds(judge: string): Set<number> {
    const out = new Set<number>();
    for (const e of this.events)
      if (
        (e.type === 'accept' || e.type === 'verdict') &&
        e.payload?.via === judge &&
        typeof e.payload.submissionId === 'number'
      )
        out.add(e.payload.submissionId);
    return out;
  }

  /**
   * H-20: the attempt being timed, if any: its problem and when it began (epoch ms). The running one,
   * else the one paused last (H-25 leaves a problem paused while another is solved).
   */
  timedAttempt(): { problemId: string; sinceMs: number } | null {
    let best: { attempt: Attempt; state: AttemptState } | null = null;
    for (const x of this.ledger.attempts.values()) {
      if (!this.isTiming(x.attempt.problemId)) continue;
      if (x.state.phase === 'running') {
        best = x;
        break;
      }
      if (x.state.phase === 'paused' && (!best || x.state.seq > best.state.seq)) best = x;
    }
    return best && { problemId: best.attempt.problemId, sinceMs: Date.parse(best.attempt.createdAt) };
  }

  /** Whether the problem's attempt is running or paused. */
  isTiming(problemId: string): boolean {
    const cur = this.attemptOf(problemId);
    return (
      !!cur && !this.isFresh(cur.state) && (cur.state.phase === 'running' || cur.state.phase === 'paused')
    );
  }

  /** ‹ › away from an attempt with time defers it (FR-15). */
  leave(problemId: string) {
    return this.emit(problemId, 'leave');
  }
  /** ↺ (FR-17, BR-5). */
  reset(problemId: string) {
    return this.emit(problemId, 'reset');
  }
  /** "Mark as not accepted" (menu). */
  unaccept(problemId: string) {
    return this.emit(problemId, 'unaccept');
  }
  setPhase(problemId: string, phase: SolvePhase) {
    return this.emit(problemId, 'phase_changed', { phase });
  }
  /** Video opened or "Mark as solved with help" (FR-19, BR-8). */
  markHelp(problemId: string) {
    return this.emit(problemId, 'help_marked');
  }
  markIndependent(problemId: string) {
    return this.emit(problemId, 'help_unmarked');
  }
  /** Injected verdict (G-13: manual acceptance; verdict rendering tested with an injected event). */
  verdict(problemId: string, text: string) {
    return this.emit(problemId, 'verdict', { text });
  }

  /** Undo the event `seq` (the active flash's), as a compensating event. */
  async undo(seq: number): Promise<DomainEvent> {
    const target = this.events.find((e) => e.seq === seq);
    if (!target) throw new GuardError(`no event ${seq}`);
    const entry = this.ledger.attempts.get(target.attemptId);
    if (!entry || !canUndo(entry.state, seq)) throw new GuardError(`event ${seq} cannot be undone`);
    const e = await this.append(entry.attempt, 'undo', null, seq);
    this.undoable = null;
    this.changed();
    return e;
  }

  /**
   * H-19: put a problem from the Revision tab on today's card. A problem already in today's plan
   * keeps its place (marked for revision when solved); otherwise it is added at the end.
   * Returns its index in today's plan.
   */
  async revise(date: string, problemId: string): Promise<number> {
    const plan = [...(await this.ensurePlan(date))];
    const done = this.status.done(problemId);
    const at = plan.findIndex((x) => x.problemId === problemId);
    if (at >= 0) {
      // An extra stays an extra (H-25), so it still counts apart from the plan.
      const origin = isExtra(plan[at]!) ? 'extra-revision' : 'revision';
      if (done && plan[at]!.origin !== origin) {
        plan[at] = { ...plan[at]!, origin };
        await this.savePlan(date, plan);
      }
      return at;
    }
    return this.addToday(date, problemId, done ? 'revision' : 'resume');
  }

  /**
   * H-25 "Solve now": put any problem of the sheet on the card, apart from today's plan. One that is in
   * the plan already keeps its place there; a solved one is revised. Returns its index.
   */
  async solveNow(date: string, problemId: string): Promise<number> {
    const plan = await this.ensurePlan(date);
    if (plan.some((x) => x.problemId === problemId)) return this.revise(date, problemId);
    return this.addToday(date, problemId, this.status.done(problemId) ? 'extra-revision' : 'extra');
  }

  private async addToday(date: string, problemId: string, origin: PlanItem['origin']): Promise<number> {
    const plan = this.plan(date);
    const globalSeq = this.catalog.problem(problemId).placements[0]!.globalSeq;
    await this.savePlan(date, [...plan, { seq: plan.length, problemId, globalSeq, origin }]);
    return plan.length;
  }

  /** "Remove from today" (G-10): drops today's item, keeps every attempt. Returns the previous plan for Undo. */
  async removeFromToday(date: string, problemId: string): Promise<PlanItem[]> {
    const before = [...this.plan(date)];
    await this.savePlan(date, removeFromPlan(before, problemId));
    return before;
  }
  async restorePlan(date: string, items: PlanItem[]) {
    await this.savePlan(date, items);
  }

  async setWatched(videoId: string, watched: boolean) {
    await this.store.setWatched(videoId, watched);
    if (watched) this.watchedSet.add(videoId);
    else this.watchedSet.delete(videoId);
    this.changed();
  }

  /**
   * Settings apply at once (FR-70): the new value shows immediately, so quick changes in a row (a Stepper
   * clicked twice) build on each other; if the write fails the old value comes back and the error is thrown.
   */
  async updateSettings<K extends SettingsKey>(key: K, value: Settings[K]) {
    const before = this.settingsValue;
    this.settingsValue = { ...before, [key]: value };
    this.changed();
    try {
      await this.store.setSetting(key, value);
    } catch (e) {
      if (this.settingsValue[key] === value) {
        this.settingsValue = { ...this.settingsValue, [key]: before[key] };
        this.changed();
      }
      throw e;
    }
  }

  async saveChallenge(c: Challenge) {
    await this.store.saveChallenge(c);
    this.challengeList = [...this.challengeList.filter((x) => x.id !== c.id), c];
    this.changed();
  }
  async deleteChallenge(id: string) {
    await this.store.deleteChallenge(id);
    this.challengeList = this.challengeList.filter((x) => x.id !== id);
    this.changed();
  }

  /** Make sure today's plan exists (built once per day in sheet order, then stored). */
  async ensurePlan(date: string): Promise<readonly PlanItem[]> {
    if (!this.plans[date]) {
      // H-25: an extra still running at the day change stays reachable on the card.
      const id = this.running()?.attempt.problemId;
      const extra = id !== undefined && this.isExtraOn(id);
      await this.savePlan(
        date,
        buildPlan(this.catalog, this.status, extra ? { exclude: new Set([id]) } : {}),
      );
      if (extra) await this.addToday(date, id, 'extra');
    }
    return this.plan(date);
  }

  async refreshNow(): Promise<Stamp> {
    this.lastNow = await this.store.now();
    return this.lastNow;
  }

  /* ------------------------------ internals ---------------------------- */

  /** The problem was an extra on the last day that planned it. */
  private isExtraOn(problemId: string): boolean {
    const last = Object.keys(this.plans)
      .sort()
      .reverse()
      .map((d) => this.plans[d]!.find((x) => x.problemId === problemId))
      .find((x) => x !== undefined);
    return !!last && isExtra(last);
  }

  /** A reset attempt is spent: the next start creates a new attempt with a fresh target. */
  private isFresh(s: AttemptState) {
    return s.wasReset && s.phase === 'ready';
  }

  private async emit(
    problemId: string,
    type: Exclude<EventType, 'undo'>,
    payload: Record<string, unknown> | null = null,
    opts: { session?: boolean; undoable?: boolean } = {},
  ) {
    const cur = this.attemptOf(problemId);
    const reuse = cur && !this.isFresh(cur.state) ? cur : undefined;
    const probe = reuse?.state ?? initialAttempt('');
    if (!canApply(probe, type)) throw new GuardError(`${type} not allowed while ${probe.phase}`);
    if (
      opts.session !== false &&
      !this.isExtraToday(problemId) && // H-25: extras belong to no session
      (type === 'start' || type === 'accept' || (type === 'resume' && this.newDay()))
    )
      await this.ensureSession();
    const attempt = reuse?.attempt;
    // H-19: a new attempt on a solved problem is a revision.
    if (!attempt && this.status.done(problemId)) payload = { ...payload, revision: true };
    if (!attempt) {
      const prob = this.catalog.problem(problemId);
      const { targetSec, source } = targetFor(this.settings.session, this.catalog.pacing, prob.difficulty);
      const e = await this.append(
        null,
        type,
        payload,
        null,
        {
          problemId,
          targetSec,
          targetSource: source,
          clockMode: this.settings.session.clock,
          catalogVersion: this.catalog.version,
        },
        probe,
      );
      return this.after(e, opts.undoable !== false);
    }
    const e = await this.append(attempt, type, payload, null);
    return this.after(e, opts.undoable !== false);
  }

  /** `undoable`: false for changes the user didn't make here (a judge's background acceptance). */
  private async after(e: DomainEvent, undoable = true): Promise<DomainEvent> {
    if (!undoable) {
      // Leaves the card's flash and Undo as they are.
    } else if (e.type === 'accept' || e.type === 'leave' || e.type === 'reset' || e.type === 'help_marked') {
      const a = this.ledger.attempts.get(e.attemptId)!;
      this.undoable = {
        kind: e.type,
        seq: e.seq,
        attemptId: e.attemptId,
        problemId: a.attempt.problemId,
        at: e.at,
      };
    } else if (e.type !== 'phase_changed' && e.type !== 'verdict') {
      // A new state change replaces the flash (state-management §3).
      this.undoable = null;
    }
    await this.checkSessionEnd(e.at);
    this.changed();
    return e;
  }

  private async append(
    attempt: Attempt | null,
    type: EventType,
    payload: Record<string, unknown> | null,
    undoesSeq: number | null,
    newAttempt?: Parameters<DomainStore['append']>[0]['newAttempt'],
    probe?: AttemptState,
  ): Promise<DomainEvent> {
    const base = attempt ? this.ledger.attempts.get(attempt.id)!.state : (probe ?? initialAttempt(''));
    const next = applyEvent(base, {
      ...nullEvent(),
      seq: base.seq + 1,
      attemptId: base.attemptId,
      type,
      payload,
      undoesSeq,
      at: this.lastNow,
    });
    const res = await this.store.append({
      attemptId: attempt?.id ?? null,
      ...(newAttempt ? { newAttempt } : {}),
      type,
      payload,
      undoesSeq,
      sessionId: this.isExtraToday((attempt ?? newAttempt)!.problemId)
        ? null
        : (this.currentSession()?.id ?? null),
      runningAfter: isRunning(next),
    });
    if (!attempt) this.attempts = [...this.attempts, res.attempt];
    this.events = [...this.events, res.event];
    this.lastNow = res.event.at;
    this.ledgerCache = null;
    this.statusCache = null;
    return res.event;
  }

  /** Q-4: the last session began on an earlier local day, so time recorded now opens today's. */
  private newDay(): boolean {
    const last = this.sessionsList.at(-1);
    return !!last && last.endedAt !== null && localDate(last.startedAt) !== localDate(this.lastNow.wall);
  }

  private async ensureSession() {
    if (!this.currentSession()) this.sessionsList = [...this.sessionsList, await this.store.startSession()];
  }

  private async checkSessionEnd(now: Stamp) {
    const s = this.currentSession();
    if (!s) return;
    const dayOver = sessionOutlivedItsDay(this.settings.session, s.startedAt, now.wall);
    if (!dayOver) {
      const ms = sessionMs(this.ledger, s.id, now);
      const accepted = sessionAccepted(this.ledger, s.id, this.events);
      if (!sessionEnded(this.settings.session, ms, accepted)) return;
    }
    const ended = await this.store.endSession(s.id);
    this.sessionsList = this.sessionsList.map((x) => (x.id === s.id ? ended : x));
    for (const fn of this.sessionEndedListeners) fn(ended);
    // Q-4: at the day's end an open-ended session stops: a running timer pauses (the session has
    // ended, so this pause belongs to none, and the next ▶ starts today's session from 0).
    if (dayOver) {
      for (const { attempt, state } of this.ledger.attempts.values())
        if (state.phase === 'running') await this.emit(attempt.problemId, 'pause', { reason: 'day_end' });
    }
  }

  /** Call periodically while running so a time-based session end is noticed (G-12, G-16). */
  async tick(): Promise<void> {
    const now = await this.refreshNow();
    await this.checkSessionEnd(now);
  }

  private async savePlan(date: string, items: PlanItem[]) {
    await this.store.setPlan(date, items);
    this.plans = { ...this.plans, [date]: items };
    this.changed();
  }

  private changeCount = 0;
  /** Increases on every change; a cheap snapshot key for UI subscriptions. */
  get version(): number {
    return this.changeCount;
  }

  private changed() {
    this.changeCount++;
    for (const fn of this.listeners) fn();
  }
}

function nullEvent(): DomainEvent {
  return {
    seq: 0,
    attemptId: '',
    type: 'pause',
    at: { wall: '1970-01-01T00:00:00Z', monoMs: 0, bootId: '' },
    payload: null,
    undoesSeq: null,
    sessionId: null,
  };
}
