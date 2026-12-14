import { spokenDuration } from '@dsa/core';

/** Phase 4+ adds the Actions Card, Problems, History and Settings here. */

/** Ready status copy (AC-15, F-8): "(sheet pace)" only when "Adjust by difficulty" is on. */
export function readyStatus(targetSec: number, sheetPace: boolean): string {
  return `Ready · target ${spokenDuration(targetSec)}${sheetPace ? ' (sheet pace)' : ''}`;
}
