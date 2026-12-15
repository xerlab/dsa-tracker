/** Settings keys and defaults (data-model.md §3.1, from the prototype's defaultSettings). */
import type { LevelId } from '../catalog/model';
import { sheetPaceMinutes } from '../catalog/load';
import type { PacingStep } from '@dsa/catalog';
import type { ClockMode } from './types';

export interface HabitSettings {
  on: boolean;
  time: string;
  minutes: number;
  /** Saturday first (BR-14): Sa Su Mo Tu We Th Fr. */
  days: [boolean, boolean, boolean, boolean, boolean, boolean, boolean];
  remind: string;
  /** Kept for stored settings only: H-3 removed "Start the session timer by itself"; nothing reads it. */
  autoStart: boolean;
}

export interface SessionSettings {
  /** After a time, after N accepted problems, or open-ended (D-3, FR-72). */
  ends: 'time' | 'problems' | 'open';
  minutes: number;
  problems: number;
  /** Show a summary (screen still undesigned, OQ-27 / G-16) or keep going quietly. */
  onEnd: 'summary' | 'quiet';
  /** Default problem length in minutes (FR-31, [APPROVED] 30). */
  problemMin: number;
  /** "Adjust by difficulty": use the sheet's FAQ pacing. */
  sheetPacing: boolean;
  clock: ClockMode;
}

export interface AppearanceSettings {
  theme: 'light' | 'dark';
  palette: 'teal' | 'green' | 'indigo' | 'amber' | 'sky';
}

/** UI state persisted across launches. No history view: F-5 keeps only the year view. */
export interface UiSettings {
  expanded: boolean;
  problemsMode: 'level' | 'topic';
  level: LevelId;
  historyMetric: 'solved' | 'time';
}

/** H-17: judge accounts. Codeforces sync is off until the user turns it on. */
export interface JudgeSettings {
  codeforces: {
    handle: string;
    on: boolean;
    /** The first full read of the history is done. */ full: boolean;
  };
}

export interface Settings {
  habit: HabitSettings;
  session: SessionSettings;
  appearance: AppearanceSettings;
  ui: UiSettings;
  judges: JudgeSettings;
}

export const DEFAULT_SETTINGS: Settings = {
  habit: {
    on: true,
    time: '07:00',
    minutes: 60,
    days: [true, true, true, true, true, true, false],
    remind: '10',
    autoStart: true,
  },
  session: {
    ends: 'time',
    minutes: 90,
    problems: 3,
    onEnd: 'summary',
    problemMin: 30,
    sheetPacing: false,
    clock: 'countdown',
  },
  // G-17: light on first launch, then the user's choice persists.
  appearance: { theme: 'light', palette: 'teal' },
  ui: { expanded: true, problemsMode: 'level', level: 'C1', historyMetric: 'solved' },
  judges: { codeforces: { handle: '', on: false, full: false } },
};

export type SettingsKey = keyof Settings;

/** Merge stored values over the defaults, key by key, so a newer app tolerates older stored settings. */
export function mergeSettings(stored: Partial<Record<SettingsKey, unknown>>): Settings {
  const out = structuredClone(DEFAULT_SETTINGS);
  for (const key of Object.keys(DEFAULT_SETTINGS) as SettingsKey[]) {
    const v = stored[key];
    if (v && typeof v === 'object' && !Array.isArray(v)) Object.assign(out[key], v);
  }
  return out;
}

/**
 * The target frozen at start (FR-31, BR-10): the default length, or the sheet pace when
 * "Adjust by difficulty" is on; no difficulty falls back to the default (EC-9).
 */
export function targetFor(
  session: SessionSettings,
  pacing: readonly PacingStep[],
  difficulty: number | null,
): { targetSec: number; source: 'default' | 'sheet' } {
  const sheet = session.sheetPacing ? sheetPaceMinutes(pacing, difficulty) : null;
  return sheet !== null
    ? { targetSec: sheet * 60, source: 'sheet' }
    : { targetSec: session.problemMin * 60, source: 'default' };
}
