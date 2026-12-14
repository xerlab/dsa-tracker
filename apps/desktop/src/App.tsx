/**
 * Phase 0 walking skeleton (deliberately unstyled beyond the ported tokens).
 * It proves: tray → flyout, one problem with ▶/❚❚, time persisted by the Rust backend,
 * and recovery as Paused after a kill. The real Actions Card arrives in Phase 4.
 */
import { useCallback, useEffect, useState } from 'react';
import { formatDuration, type PlatformServices } from '@dsa/core';
import '@dsa/design-system/base.css';
import '@fontsource-variable/manrope/wght.css';
import './skeleton.css';
import type { Backend, SkeletonState } from './backend';

interface Props {
  backend: Backend;
  platform: PlatformServices;
}

export function App({ backend, platform }: Props) {
  const [snap, setSnap] = useState<{ s: SkeletonState; at: number } | null>(null);
  const [now, setNow] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const state = snap?.s ?? null;

  const apply = useCallback((s: SkeletonState) => {
    const at = performance.now();
    setSnap({ s, at });
    setNow(at);
  }, []);

  // Re-sync from the backend (the source of truth) every second and whenever the flyout is shown.
  useEffect(() => {
    let alive = true;
    const sync = () =>
      backend.getState().then(
        (s) => alive && apply(s),
        (e) => alive && setError(String(e)),
      );
    void sync();
    const id = window.setInterval(sync, 1000);
    const onVisible = () => document.visibilityState === 'visible' && void sync();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      alive = false;
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [backend, apply]);

  // Per-frame interpolation for the hundredths while running (never persisted).
  useEffect(() => {
    if (state?.status !== 'running') return;
    let raf = 0;
    const tick = () => {
      setNow(performance.now());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state?.status]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && void platform.flyout.hide();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [platform]);

  if (!state || !snap) return <main className="ds-root skeleton">{error ?? 'Loading…'}</main>;

  const elapsed = state.elapsedMs + (state.status === 'running' ? Math.max(0, now - snap.at) : 0);
  const hundredths = String(Math.floor((elapsed % 1000) / 10)).padStart(2, '0');

  const onToggle = async () => {
    const wasReady = state.status === 'ready';
    apply(await backend.toggle());
    if (wasReady) {
      const r = await platform.openUrl(state.problemUrl);
      if (!r.ok) setError(`Couldn't open the browser · ${r.error}`);
    }
  };

  const label =
    state.status === 'running'
      ? 'Solving'
      : state.status === 'paused'
        ? `Paused · ${formatDuration(elapsed / 1000)} so far${state.recovered ? ' · restored after an unexpected exit' : ''}`
        : 'Ready';

  return (
    <main className="ds-root skeleton">
      <div className="row">
        <button
          type="button"
          className="ring"
          onClick={() => void onToggle()}
          aria-label={
            state.status === 'running' ? 'Pause' : state.status === 'paused' ? 'Resume' : 'Start problem'
          }
        >
          {state.status === 'running' ? '❚❚' : '▶'}
        </button>
        <div className="title">
          <div className="name">{state.problemName}</div>
          <div className="sub">{state.problemId} · walking skeleton</div>
        </div>
        <div className="clock ds-tabular ds-ltr-isolate" aria-label="Elapsed time">
          {formatDuration(elapsed / 1000)}
          <span className="hs">.{hundredths}</span>
        </div>
      </div>
      <div className="status">
        <span className={`dot ${state.status}`} /> {error ?? label}
      </div>
      <div className="probe" aria-hidden>
        <div className="scroll">
          {Array.from({ length: 12 }, (_, i) => (
            <div key={i}>token probe row {i + 1}</div>
          ))}
        </div>
        <div className="mix" title="color-mix(in srgb, var(--acc) 35%, transparent)" />
      </div>
    </main>
  );
}
