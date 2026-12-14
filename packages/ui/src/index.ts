/** Product components and screens (approved variants only). Phase 4: the Actions Card; Phase 6: the upper area. */
import { spokenDuration } from '@dsa/core';

export * from './card/view';
export * from './card/ActionsCard';
export * from './card/useActionsCard';
export * from './card/liveClock';
export * from './upper/problemsData';
export * from './upper/historyData';
export * from './upper/ProblemsPanel';
export * from './upper/HistoryPanel';
export * from './upper/UpperArea';

/** Ready status copy (AC-15, F-8): "(sheet pace)" only when "Adjust by difficulty" is on. */
export function readyStatus(targetSec: number, sheetPace: boolean): string {
  return `Ready · target ${spokenDuration(targetSec)}${sheetPace ? ' (sheet pace)' : ''}`;
}
