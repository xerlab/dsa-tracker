import { formatWall, MemoryDomainStore, type DomainStore, type Stamp } from '@dsa/core';
import { listen } from '@tauri-apps/api/event';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, type Subscribe } from './App';
import { tauriDomainStore } from './domainStore';
import { createPlatform, isTauri, noShell } from './platform';

const root = document.getElementById('root');
if (!root) throw new Error('#root missing');

/** The web preview (no Tauri): in-memory data on the page's own clock; nothing persists. */
const pageClock = {
  now: (): Stamp => ({
    wall: formatWall(Date.now(), -new Date().getTimezoneOffset()),
    monoMs: Math.round(performance.now()),
    bootId: 'web',
  }),
};

// The web preview exists in dev builds only: a release build drops it (and its in-memory store).
const store: DomainStore = isTauri()
  ? tauriDomainStore()
  : import.meta.env.DEV
    ? new MemoryDomainStore(pageClock)
    : noShell();

/** Subscribes to a backend event; `undefined` in the web preview. */
const on = (event: string): Subscribe | undefined =>
  isTauri()
    ? (fn) => {
        let off: (() => void) | undefined;
        let cancelled = false;
        void listen(event, () => fn()).then((un) => {
          if (cancelled) un();
          else off = un;
        });
        return () => {
          cancelled = true;
          off?.();
        };
      }
    : undefined;

// Where the card sits in the transparent window (shell.rs `apply_layout`); a click in the shadow room
// around it is a click outside the flyout, so it hides like one.
const platform = createPlatform();
if (isTauri()) {
  void listen<Record<'top' | 'right' | 'bottom' | 'left', number>>('flyout-insets', (e) => {
    for (const [side, px] of Object.entries(e.payload)) {
      document.documentElement.style.setProperty(`--inset-${side}`, `${px}px`);
    }
  });
  document.addEventListener('mousedown', (e) => {
    if (e.target === document.body || e.target === document.documentElement) {
      void platform.flyout.hide();
    }
  });
}

const onTrayToggle = on('tray-toggle');
const onReload = on('domain-reload');
const onOpenSettings = on('open-settings');

createRoot(root).render(
  <StrictMode>
    <App
      store={store}
      platform={platform}
      {...(onTrayToggle ? { onTrayToggle } : {})}
      {...(onReload ? { onReload } : {})}
      {...(onOpenSettings ? { onOpenSettings } : {})}
    />
  </StrictMode>,
);
