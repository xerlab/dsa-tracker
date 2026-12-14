/**
 * Whether the page is on screen (`document.visibilityState`). While the flyout is hidden the shell
 * marks the WebView invisible (NFR-4); Rust keeps the clock, the heartbeat, the tray tooltip and the
 * reminder going, so the page can stop its display-only work.
 */
import { useSyncExternalStore } from 'react';

const subscribe = (fn: () => void) => {
  document.addEventListener('visibilitychange', fn);
  return () => document.removeEventListener('visibilitychange', fn);
};

export function usePageVisible(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => document.visibilityState !== 'hidden',
    () => true,
  );
}
