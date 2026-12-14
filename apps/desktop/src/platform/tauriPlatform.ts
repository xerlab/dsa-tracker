/**
 * PlatformServices implemented with Tauri commands. The OS-specific work happens in Rust
 * (`src-tauri/src/platform/{windows,linux}.rs`); this file only marshals calls.
 */
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type { PlatformInfo, PlatformServices, PowerEvent, Result } from '@dsa/core';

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
    openUrl: (url) => call('platform_open_url', { url }),
    copyText: (text) => call('platform_copy_text', { text }),
    tray: {
      setStatus: (status) => call('platform_tray_status', { status }),
    },
    flyout: {
      hide: () => call('platform_flyout_hide'),
      setContentHeight: (px) => call('platform_flyout_height', { px }),
    },
    // Phase 8: toast (Windows, needs MSIX identity) / libnotify (Linux).
    notify: async () => ({ ok: false, error: 'not implemented until phase 8' }),
    autostart: {
      // Phase 5: MSIX StartupTask / XDG autostart. Off by default (G-6).
      isEnabled: async () => ({ ok: true, value: false }),
      setEnabled: async () => ({ ok: false, error: 'not implemented until phase 5' }),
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
