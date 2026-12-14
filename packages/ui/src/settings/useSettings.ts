/**
 * Settings controller (TD-20): reads the tracker's settings and challenges and writes every change at once
 * (FR-70: no Save button). Progress comes from the same ledger as the card and the upper area (BR-15).
 */
import {
  historyIndex,
  localDate,
  type Catalog,
  type Challenge,
  type HabitSettings,
  type SessionSettings,
  type Stamp,
  type Tracker,
} from '@dsa/core';
import type { Palette } from '@dsa/design-system';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { challengeData, challengeTopics } from './settingsData';
import type { SettingsViewProps, Theme } from './SettingsView';

export function useSettings(opts: {
  tracker: Tracker;
  catalog: Catalog;
  clock: { now(): Stamp };
  topicLabel: (id: string) => string;
}): Omit<SettingsViewProps, 'onClose' | 'openChallenge' | 'newId'> {
  const { tracker, catalog, clock, topicLabel } = opts;
  const version = useSyncExternalStore(
    useCallback((fn: () => void) => tracker.subscribe(fn), [tracker]),
    () => tracker.version,
  );
  const topics = useMemo(() => challengeTopics(catalog), [catalog]);
  const today = localDate(clock.now().wall);

  const data = useMemo(() => {
    void version;
    const now = clock.now();
    return challengeData({
      catalog,
      status: tracker.status,
      days: historyIndex(tracker.ledger, now),
      today,
      topicLabel,
      topics,
    });
  }, [tracker, catalog, clock, today, topicLabel, topics, version]);

  const handlers = useMemo(
    () => ({
      onHabit: (v: HabitSettings) => void tracker.updateSettings('habit', v),
      onSession: (v: SessionSettings) => void tracker.updateSettings('session', v),
      onTheme: (theme: Theme) =>
        void tracker.updateSettings('appearance', { ...tracker.settings.appearance, theme }),
      onPalette: (palette: Palette) =>
        void tracker.updateSettings('appearance', { ...tracker.settings.appearance, palette }),
      onCreateChallenge: (c: Challenge) => void tracker.saveChallenge(c),
      onDeleteChallenge: (id: string) => void tracker.deleteChallenge(id),
    }),
    [tracker],
  );

  const { habit, session, appearance } = tracker.settings;
  return {
    habit,
    session,
    theme: appearance.theme,
    palette: appearance.palette,
    challenges: tracker.challenges,
    data,
    ...handlers,
  };
}
