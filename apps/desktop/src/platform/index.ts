import { createFakePlatform, type PlatformServices } from '@dsa/core';
import { createTauriPlatform } from './tauriPlatform';

/** The one place that knows whether we run inside the Tauri shell. */
export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/** A release build runs only inside the shell; the fake platform is for the dev web preview. */
export function createPlatform(): PlatformServices {
  return isTauri()
    ? createTauriPlatform()
    : import.meta.env.DEV
      ? createFakePlatform({ os: 'web' })
      : noShell();
}

export function noShell(): never {
  throw new Error('DSA Tracker runs inside its desktop shell');
}
