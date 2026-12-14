/**
 * The core `DomainStore` port over Tauri commands (architecture.md §3). Rust stamps every event
 * with its clock and persists it in one SQLite transaction (apps/desktop/src-tauri/src/domain.rs).
 */
import { invoke as tauriInvoke } from '@tauri-apps/api/core';
import type {
  AppendRequest,
  AppendResult,
  Challenge,
  DomainSnapshot,
  DomainStore,
  PlanItem,
  Session,
  SettingsKey,
  Stamp,
} from '@dsa/core';

export type Invoke = <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;

export function tauriDomainStore(invoke: Invoke = tauriInvoke): DomainStore {
  return {
    load: () => invoke<DomainSnapshot>('domain_snapshot'),
    now: () => invoke<Stamp>('domain_now'),
    append: (req: AppendRequest) =>
      invoke<AppendResult>('domain_append', {
        req: { ...req, payload: req.payload ?? null, undoesSeq: req.undoesSeq ?? null },
      }),
    startSession: () => invoke<Session>('domain_session_start'),
    endSession: (id: string) => invoke<Session>('domain_session_end', { id }),
    setSetting: (key: SettingsKey, value: unknown) => invoke<void>('domain_set_setting', { key, value }),
    setPlan: (date: string, items: PlanItem[]) => invoke<void>('domain_set_plan', { date, items }),
    setWatched: (videoId: string, watched: boolean) =>
      invoke<void>('domain_set_watched', { videoId, watched }),
    saveChallenge: (challenge: Challenge) => invoke<void>('domain_save_challenge', { challenge }),
    deleteChallenge: (id: string) => invoke<void>('domain_delete_challenge', { id }),
  };
}
