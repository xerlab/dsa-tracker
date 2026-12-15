/**
 * PlatformServices: the only way shared code (core, ui) reaches the operating system.
 * See docs/technical/architecture.md §3 and platform-integration.md.
 *
 * Implementations:
 *  - apps/desktop/src/platform/tauriPlatform.ts → Tauri commands → Rust `platform::{windows,linux}`
 *  - createFakePlatform() below → tests and the web build (visual regression)
 *
 * Rules: no `if (os === …)` outside the platform layer. Every capability is async and never throws
 * for expected failures: it returns a Result so the UI can show the quiet inline error (EC-1).
 */
import type { HabitSettings } from './domain/settings';

export type Result<T = void> = { ok: true; value: T } | { ok: false; error: string };

export type TrayState = 'idle' | 'running' | 'paused' | 'overtime';

export interface TrayStatus {
  state: TrayState;
  /** Mirrors the prototype taskbar pill: "29:58 · Summation of Four", "Paused · …", "1/3 today". */
  tooltip: string;
  /**
   * While an attempt runs: its time `elapsedMs` at backend monotonic `atMonoMs`, so the shell can keep
   * the tooltip ticking while the flyout is hidden and its timers are throttled (FR-82, EC-2).
   */
  live?: TrayLive;
}

export interface TrayLive {
  elapsedMs: number;
  atMonoMs: number;
  /** Countdown target in seconds; null in stopwatch mode. */
  targetSec: number | null;
  name: string;
}

export interface NotifyRequest {
  title: string;
  body: string;
  /** FR-80: notifications are silent by default. */
  silent: boolean;
}

export type PowerEvent = 'suspend' | 'resume';

export interface OpenUrlOptions {
  /** H-11: keep the flyout in view (and focused again) once the browser has opened the link. */
  returnToFlyout?: boolean;
}

/** The last time the database had to be recovered (NFR-10), shown in Settings (Q-9). */
/** What restoring a backup brought in (H-18). */
export interface RestoreSummary {
  attempts: number;
  events: number;
  /** When the backup was made (wall time with offset). */
  exportedAt: string;
}

export interface RecoveryInfo {
  /** Local date of the recovery, "YYYY-MM-DD". */
  on: string;
  /** Date of the backup restored, or null when none could be read and the app started empty. */
  backup: string | null;
  /** File name the damaged database was kept under, beside the new one. */
  kept: string;
}

export type Unsubscribe = () => void;

export interface PlatformInfo {
  /** For diagnostics only. Shared code must not branch on it. */
  os: 'windows' | 'linux' | 'macos' | 'web' | 'test';
  /** True when the tray can deliver click events (Windows); false on AppIndicator (G-4). */
  trayClickSupported: boolean;
  /** True when the app may position its own window (false on Wayland, risk R3). */
  windowPositioningSupported: boolean;
}

export interface PlatformServices {
  info(): Promise<PlatformInfo>;

  /** Open a URL in the default browser (FR-11, FR-18). Never embeds the judge. */
  openUrl(url: string, options?: OpenUrlOptions): Promise<Result>;

  /** Copy text to the clipboard ("Copy problem link", EC-1 "Copy link"). */
  copyText(text: string): Promise<Result>;

  tray: {
    setStatus(status: TrayStatus): Promise<Result>;
  };

  flyout: {
    /** Hide the flyout; timers keep running (FR-35). */
    hide(): Promise<Result>;
    /** Resize keeping the tray-side edge fixed (platform-integration §2). */
    setContentHeight(px: number): Promise<Result>;
  };

  notify(req: NotifyRequest): Promise<Result>;

  /**
   * The habit reminder (FR-81) is scheduled in the shell, so it fires while the flyout is hidden:
   * send the effective habit settings at launch and whenever they change.
   */
  scheduleHabit(habit: HabitSettings): Promise<Result>;

  autostart: {
    /** G-6: off by default; explicit opt-in. */
    isEnabled(): Promise<Result<boolean>>;
    setEnabled(enabled: boolean): Promise<Result>;
  };

  onPower(listener: (event: PowerEvent) => void): Unsubscribe;

  /** The last database recovery, or null if there was none (Q-9). */
  recovery(): Promise<Result<RecoveryInfo | null>>;

  /** Your data (H-18): files go to the Downloads folder, which is then shown; each returns the path. */
  data: {
    exportBackup(): Promise<Result<string>>;
    saveCsv(text: string): Promise<Result<string>>;
    /** Replaces all personal data with the backup's (a copy of the current data is kept first). */
    restoreBackup(text: string): Promise<Result<RestoreSummary>>;
  };
}

/** A recording fake for tests and the web build. */
export interface FakePlatform extends PlatformServices {
  readonly calls: ReadonlyArray<{ method: string; args: unknown[] }>;
  /** Make openUrl fail, to exercise EC-1. */
  failOpenUrl: boolean;
  emitPower(event: PowerEvent): void;
  /** What `recovery()` returns (null: none). */
  lastRecovery: RecoveryInfo | null;
  /** Make `data.restoreBackup` fail with this message. */
  restoreError: string | null;
}

export function createFakePlatform(info: Partial<PlatformInfo> = {}): FakePlatform {
  const calls: { method: string; args: unknown[] }[] = [];
  const powerListeners = new Set<(e: PowerEvent) => void>();
  let autostart = false;
  const ok = <T>(value: T): Result<T> => ({ ok: true, value });
  const record = (method: string, ...args: unknown[]) => calls.push({ method, args });

  const fake: FakePlatform = {
    calls,
    failOpenUrl: false,
    async info() {
      return { os: 'test', trayClickSupported: true, windowPositioningSupported: true, ...info };
    },
    async openUrl(url) {
      record('openUrl', url);
      return fake.failOpenUrl ? { ok: false, error: 'Could not open the browser' } : ok(undefined);
    },
    async copyText(text) {
      record('copyText', text);
      return ok(undefined);
    },
    tray: {
      async setStatus(status) {
        record('tray.setStatus', status);
        return ok(undefined);
      },
    },
    flyout: {
      async hide() {
        record('flyout.hide');
        return ok(undefined);
      },
      async setContentHeight(px) {
        record('flyout.setContentHeight', px);
        return ok(undefined);
      },
    },
    async notify(req) {
      record('notify', req);
      return ok(undefined);
    },
    async scheduleHabit(habit) {
      record('scheduleHabit', habit);
      return ok(undefined);
    },
    autostart: {
      async isEnabled() {
        return ok(autostart);
      },
      async setEnabled(enabled) {
        record('autostart.setEnabled', enabled);
        autostart = enabled;
        return ok(undefined);
      },
    },
    onPower(listener) {
      powerListeners.add(listener);
      return () => powerListeners.delete(listener);
    },
    emitPower(event) {
      powerListeners.forEach((l) => l(event));
    },
    lastRecovery: null,
    async recovery() {
      return ok(fake.lastRecovery);
    },
    data: {
      async exportBackup() {
        record('data.exportBackup');
        return ok('Downloads/dsa-tracker-backup.json');
      },
      async saveCsv(text) {
        record('data.saveCsv', text);
        return ok('Downloads/dsa-tracker-progress.csv');
      },
      async restoreBackup(text) {
        record('data.restoreBackup', text);
        return fake.restoreError
          ? { ok: false, error: fake.restoreError }
          : ok({ attempts: 0, events: 0, exportedAt: '' });
      },
    },
    restoreError: null,
  };
  return fake;
}
