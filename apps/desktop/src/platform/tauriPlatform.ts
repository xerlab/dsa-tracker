/**
 * PlatformServices implemented with Tauri commands. The OS-specific work happens in Rust
 * (`src-tauri/src/platform/{windows,linux}.rs`); this file only marshals calls.
 */
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type {
  PlatformInfo,
  PlatformServices,
  PowerEvent,
  RecoveryInfo,
  RestoreSummary,
  Result,
} from '@dsa/core';

async function call<T = void>(cmd: string, args?: Record<string, unknown>): Promise<Result<T>> {
  try {
    return { ok: true, value: await invoke<T>(cmd, args) };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

export function createTauriPlatform(): PlatformServices {
  return {
    async info() {
      const r = await call<PlatformInfo>('platform_info');
      if (r.ok) return r.value;
      return { os: 'windows', trayClickSupported: true, windowPositioningSupported: true };
    },
    openUrl: (url, options) =>
      call('platform_open_url', { url, returnToFlyout: options?.returnToFlyout ?? false }),
    // The WebView's async clipboard API: the click that asks for it is the required user gesture.
    async copyText(text) {
      try {
        await navigator.clipboard.writeText(text);
        return { ok: true, value: undefined };
      } catch (e) {
        return { ok: false, error: String(e) };
      }
    },
    tray: {
      setStatus: (status) => call('platform_tray_status', { status }),
    },
    flyout: {
      hide: () => call('platform_flyout_hide'),
      setContentHeight: (px) => call('platform_flyout_height', { px }),
    },
    // Toast (Windows) / org.freedesktop.Notifications (Linux), always silent (FR-80).
    notify: ({ title, body }) => call('platform_notify', { title, body }),
    // The reminder runs in Rust (scheduler.rs), from the heartbeat.
    scheduleHabit: (habit) => call('platform_set_habit', { habit }),
    // Off by default (G-6): HKCU Run (unpackaged Windows) or XDG autostart (Linux); the MSIX
    // StartupTask arrives with the package (Phase 10).
    // Q-9: a note the shell keeps beside the database when it had to recover it.
    recovery: () => call<RecoveryInfo | null>('platform_recovery_get'),
    data: {
      exportBackup: () => call<string>('data_export_backup'),
      saveCsv: (text) => call<string>('data_save_csv', { text }),
      restoreBackup: (text) => call<RestoreSummary>('data_restore_backup', { text }),
    },
    autostart: {
      isEnabled: () => call<boolean>('platform_autostart_get'),
      setEnabled: (enabled) => call('platform_autostart_set', { enabled }),
    },
    onPower(listener) {
      let off: (() => void) | undefined;
      let cancelled = false;
      void listen<PowerEvent>('power', (e) => listener(e.payload)).then((un) => {
        if (cancelled) un();
        else off = un;
      });
      return () => {
        cancelled = true;
        off?.();
      };
    },
  };
}
