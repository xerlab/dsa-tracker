/**
 * The persistence port (architecture.md §3). The desktop app implements it over Tauri commands
 * (Rust stamps every event with its clock); tests and the web preview use MemoryDomainStore.
 */
import type { Challenge } from './progress';
import type { PlanItem } from './plan';
import type { SettingsKey } from './settings';
import type { Attempt, DomainEvent, EventType, Session, Stamp } from './types';

export interface NewAttempt {
  problemId: string;
  targetSec: number | null;
  targetSource: 'default' | 'sheet' | null;
  clockMode: Attempt['clockMode'];
  catalogVersion: string;
}

export interface AppendRequest {
  /** Existing attempt, or null with `newAttempt` to create one in the same transaction. */
  attemptId: string | null;
  newAttempt?: NewAttempt;
  type: EventType;
  payload?: Record<string, unknown> | null;
  undoesSeq?: number | null;
  sessionId: string | null;
  /** Whether an interval is open after this event (mirrored for recovery and the tray). */
  runningAfter: boolean;
}

export interface AppendResult {
  attempt: Attempt;
  event: DomainEvent;
}

export interface DomainSnapshot {
  now: Stamp;
  attempts: Attempt[];
  events: DomainEvent[];
  sessions: Session[];
  settings: Partial<Record<SettingsKey, unknown>>;
  plans: Record<string, PlanItem[]>;
  watched: string[];
  challenges: Challenge[];
}

export interface DomainStore {
  load(): Promise<DomainSnapshot>;
  now(): Promise<Stamp>;
  append(req: AppendRequest): Promise<AppendResult>;
  startSession(): Promise<Session>;
  endSession(id: string): Promise<Session>;
  setSetting(key: SettingsKey, value: unknown): Promise<void>;
  setPlan(date: string, items: PlanItem[]): Promise<void>;
  setWatched(videoId: string, watched: boolean): Promise<void>;
  saveChallenge(c: Challenge): Promise<void>;
  deleteChallenge(id: string): Promise<void>;
}

/** A controllable clock for tests and previews. */
export class ManualClock {
  private mono: number;
  private wallMs: number;
  constructor(
    startWall = '2026-12-07T19:00:00.000+02:00',
    public bootId = 'boot-1',
    private offsetMin = 120,
  ) {
    this.wallMs = Date.parse(startWall);
    this.mono = 1_000_000;
  }
  now(): Stamp {
    return { wall: formatWall(this.wallMs, this.offsetMin), monoMs: this.mono, bootId: this.bootId };
  }
  advance(ms: number) {
    this.mono += ms;
    this.wallMs += ms;
  }
  /** Move only the wall clock (a manual or DST change, EC-6). */
  shiftWall(ms: number) {
    this.wallMs += ms;
  }
  /** Sleep: wall time passes, the suspend-excluding monotonic clock does not (TD-5). */
  sleep(ms: number) {
    this.wallMs += ms;
  }
  reboot(newBootId: string, monoAfter = 5_000) {
    this.bootId = newBootId;
    this.mono = monoAfter;
  }
}

export function formatWall(utcMs: number, offsetMin: number): string {
  const local = new Date(utcMs + offsetMin * 60_000).toISOString().slice(0, 23);
  const sign = offsetMin >= 0 ? '+' : '-';
  const a = Math.abs(offsetMin);
  return `${local}${sign}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
}

/** In-memory DomainStore with the same semantics as the SQLite one. */
export class MemoryDomainStore<C extends { now(): Stamp } = ManualClock> implements DomainStore {
  attempts: Attempt[] = [];
  events: DomainEvent[] = [];
  sessions: Session[] = [];
  settings: Partial<Record<SettingsKey, unknown>> = {};
  plans: Record<string, PlanItem[]> = {};
  watched = new Set<string>();
  challenges: Challenge[] = [];
  private seq = 0;
  private ids = 0;
  constructor(public clock: C = new ManualClock() as unknown as C) {}

  async load(): Promise<DomainSnapshot> {
    return structuredClone({
      now: this.clock.now(),
      attempts: this.attempts,
      events: this.events,
      sessions: this.sessions,
      settings: this.settings,
      plans: this.plans,
      watched: [...this.watched],
      challenges: this.challenges,
    });
  }
  async now() {
    return this.clock.now();
  }
  async append(req: AppendRequest): Promise<AppendResult> {
    const at = this.clock.now();
    let attempt = req.attemptId ? this.attempts.find((a) => a.id === req.attemptId) : undefined;
    if (!attempt) {
      if (!req.newAttempt) throw new Error(`unknown attempt ${req.attemptId}`);
      attempt = { id: `a${++this.ids}`, createdAt: at.wall, ...req.newAttempt };
      this.attempts.push(attempt);
    }
    const event: DomainEvent = {
      seq: ++this.seq,
      attemptId: attempt.id,
      type: req.type,
      at,
      payload: req.payload ?? null,
      undoesSeq: req.undoesSeq ?? null,
      sessionId: req.sessionId,
    };
    this.events.push(event);
    return structuredClone({ attempt, event });
  }
  async startSession() {
    const s: Session = { id: `s${++this.ids}`, startedAt: this.clock.now().wall, endedAt: null };
    this.sessions.push(s);
    return { ...s };
  }
  async endSession(id: string) {
    const s = this.sessions.find((x) => x.id === id);
    if (!s) throw new Error(`unknown session ${id}`);
    s.endedAt ??= this.clock.now().wall;
    return { ...s };
  }
  async setSetting(key: SettingsKey, value: unknown) {
    this.settings[key] = structuredClone(value);
  }
  async setPlan(date: string, items: PlanItem[]) {
    this.plans[date] = structuredClone(items);
  }
  async setWatched(videoId: string, watched: boolean) {
    if (watched) this.watched.add(videoId);
    else this.watched.delete(videoId);
  }
  async saveChallenge(c: Challenge) {
    this.challenges = [...this.challenges.filter((x) => x.id !== c.id), structuredClone(c)];
  }
  async deleteChallenge(id: string) {
    this.challenges = this.challenges.filter((x) => x.id !== id);
  }
}
