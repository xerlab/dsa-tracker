import { createFakePlatform, type PlatformServices } from '@dsa/core';
import { createTauriPlatform } from './tauriPlatform';

/** The one place that knows whether we run inside the Tauri shell. */
export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function createPlatform(): PlatformServices {
  return isTauri() ? createTauriPlatform() : createFakePlatform({ os: 'web' });
}
