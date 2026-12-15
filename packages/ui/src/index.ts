/** Product components and screens (approved variants only). Phase 4: the Actions Card; Phase 6: the upper area; Phase 7: Settings. */
import { spokenDuration } from '@dsa/core';
import { M } from './strings';

export * from './card/view';
export * from './card/ActionsCard';
export * from './card/useActionsCard';
export * from './card/liveClock';
export * from './pageVisible';
export * from './upper/problemsData';
export * from './upper/historyData';
export * from './upper/ProblemsPanel';
export * from './upper/HistoryPanel';
export * from './upper/UpperArea';
export * from './settings/settingsData';
export * from './settings/SettingsView';
export * from './settings/useSettings';
export * from './sync/useCodeforcesSync';

/** Ready status copy (AC-15, F-8): "(sheet pace)" only when "Adjust by difficulty" is on. */
export function readyStatus(targetSec: number, sheetPace: boolean): string {
  return M.readyStatus(spokenDuration(targetSec), sheetPace);
}
