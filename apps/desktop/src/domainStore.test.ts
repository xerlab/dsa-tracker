import { catalogFile } from '@dsa/catalog';
import {
  loadCatalog,
  ManualClock,
  MemoryDomainStore,
  Tracker,
  type AppendRequest,
  type Challenge,
  type PlanItem,
  type SettingsKey,
} from '@dsa/core';
import { describe, expect, it } from 'vitest';
import { tauriDomainStore, type Invoke } from './domainStore';

/**
 * A stand-in for the Rust commands with the exact command names and argument names of
 * src-tauri/src/lib.rs (Tauri maps snake_case Rust parameters to camelCase keys).
 */
function fakeBackend(mem: MemoryDomainStore) {
  const calls: string[] = [];
  const commands: Record<string, (a: Record<string, unknown>) => Promise<unknown>> = {
    domain_snapshot: () => mem.load(),
    domain_now: () => mem.now(),
    domain_append: ({ req }) => {
      const r = req as AppendRequest;
      expect(r).toHaveProperty('runningAfter');
      expect(r).toHaveProperty('payload'); // Option<Value> with #[serde(default)], sent explicitly
      expect(r).toHaveProperty('undoesSeq');
      return mem.append(r);
    },
    domain_session_start: () => mem.startSession(),
    domain_session_end: ({ id }) => mem.endSession(id as string),
    domain_set_setting: ({ key, value }) => mem.setSetting(key as SettingsKey, value),
    domain_set_plan: ({ date, items }) => mem.setPlan(date as string, items as PlanItem[]),
    domain_set_watched: ({ videoId, watched }) => mem.setWatched(videoId as string, watched as boolean),
    domain_save_challenge: ({ challenge }) => mem.saveChallenge(challenge as Challenge),
    domain_delete_challenge: ({ id }) => mem.deleteChallenge(id as string),
  };
  const invoke: Invoke = async <T>(cmd: string, args: Record<string, unknown> = {}) => {
    calls.push(cmd);
    const f = commands[cmd];
    if (!f) throw new Error(`unknown command ${cmd}`);
    return (await f(args)) as T;
  };
  return { invoke, calls };
}

describe('tauriDomainStore', () => {
  it('drives the tracker through the command surface', async () => {
    const mem = new MemoryDomainStore(new ManualClock());
    const { invoke, calls } = fakeBackend(mem);
    const catalog = loadCatalog(catalogFile);
    const t = await Tracker.open(tauriDomainStore(invoke), catalog);
    const id = t.plan('2026-12-07')[0]!.problemId;
    await t.toggle(id);
    mem.clock.advance(60_000);
    const acc = await t.accept(id);
    await t.undo(acc.seq);
    await t.setWatched('A:r9c13', true);
    await t.saveChallenge({
      id: 'c',
      kind: 'level',
      level: 'A',
      topic: null,
      start: '2026-12-07',
      due: '2026-12-27',
    });
    await t.deleteChallenge('c');
    await t.updateSettings('session', { ...t.settings.session, problemMin: 40 });
    expect(new Set(calls)).toEqual(
      new Set([
        'domain_snapshot',
        'domain_set_plan',
        'domain_session_start',
        'domain_append',
        'domain_set_watched',
        'domain_save_challenge',
        'domain_delete_challenge',
        'domain_set_setting',
      ]),
    );
    expect(mem.events.map((e) => e.type)).toEqual(['start', 'accept', 'undo']);
    expect(mem.events[2]!.undoesSeq).toBe(acc.seq);
  });

  it('passes session and clock commands through', async () => {
    const mem = new MemoryDomainStore(new ManualClock());
    const store = tauriDomainStore(fakeBackend(mem).invoke);
    expect((await store.now()).bootId).toBe('boot-1');
    const s = await store.startSession();
    expect((await store.endSession(s.id)).endedAt).not.toBeNull();
  });
});
