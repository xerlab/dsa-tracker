/**
 * App-layer bindings to the Rust backend, which owns the clock and storage (architecture.md §2 rule 2).
 * Phase 0 walking skeleton: one hard-coded problem with start / pause / resume.
 */
import { invoke } from '@tauri-apps/api/core';
import { isTauri } from './platform';

export type SkeletonStatus = 'ready' | 'running' | 'paused';

export interface SkeletonState {
  problemId: string;
  problemName: string;
  problemUrl: string;
  status: SkeletonStatus;
  /** Recorded running time, including the open interval up to the backend's "now". */
  elapsedMs: number;
  /** True when this state was produced by crash recovery at launch (restored Paused). */
  recovered: boolean;
}

export interface Backend {
  getState(): Promise<SkeletonState>;
  toggle(): Promise<SkeletonState>;
}

export function createBackend(): Backend {
  return isTauri() ? tauriBackend() : memoryBackend();
}

function tauriBackend(): Backend {
  return {
    getState: () => invoke<SkeletonState>('skeleton_state'),
    toggle: () => invoke<SkeletonState>('skeleton_toggle'),
  };
}

/** Browser-only fallback (web build, no persistence). */
export function memoryBackend(now: () => number = () => performance.now()): Backend {
  let status: SkeletonStatus = 'ready';
  let acc = 0;
  let since = 0;
  const snapshot = (): SkeletonState => ({
    problemId: 'UVa10168',
    problemName: 'Summation of Four',
    problemUrl: 'https://uva.onlinejudge.org/index.php?option=onlinejudge&page=show_problem&problem=1109',
    status,
    elapsedMs: acc + (status === 'running' ? now() - since : 0),
    recovered: false,
  });
  return {
    async getState() {
      return snapshot();
    },
    async toggle() {
      if (status === 'running') {
        acc += now() - since;
        status = 'paused';
      } else {
        since = now();
        status = 'running';
      }
      return snapshot();
    },
  };
}
