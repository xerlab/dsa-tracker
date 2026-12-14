/**
 * English UI copy (NFR-12). Generated and kept by tools/i18n/externalise.py; edit the text
 * here, and a later locale is a second object with the same keys.
 */
export const S = {
  amOrPm: 'AM or PM',
  basicKnowledgeProblemOnThe: 'Basic knowledge problem on the lesson you just watched — don’t skip',
  codeforcesProblemRating: 'Codeforces problem rating',
  easierThanThisLevelMixed: 'Easier than this level, mixed in on purpose — don’t skip',
  harderKnowledgeProblemOnAn: 'Harder knowledge problem on an earlier lesson — don’t skip',
  hour: 'Hour',
  minute: 'Minute',
  noCategory: 'no category',
  openLessonVideo: 'Open lesson video',
  startProblemOpensItIn: 'Start problem — opens it in your browser and starts the timer',
  topicHidden: 'topic hidden',
  trackingStarted: 'Tracking started',
} as const;

export type StringKey = keyof typeof S;

// ---- Composed messages (hand-written; kept by the generator) ----
/** Copy with values in it: one function per message, so a locale can reorder the words. */
export const M = {
  sheetLevel: (level: string, difficulty?: number | null) =>
    difficulty != null
      ? `Sheet level ${level} · author’s difficulty ${difficulty}/10`
      : `Sheet level ${level}`,
  openOnJudge: (name: string, judge: string) => `${name} — open on ${judge} (does not start the timer)`,
  practiceSession: (duration: string, running: boolean | undefined) =>
    `Practice session: ${duration}${running ? '' : ' (paused)'}`,
  pauseSoFar: (d: string) => `Pause timer, ${d} so far`,
  resumePausedAt: (d: string) => `Resume timer, paused at ${d}`,
  pauseOverTarget: (d: string) => `Pause timer, ${d} over target`,
  acceptedIn: (d: string) => `Accepted in ${d}`,
  decrease: (label: string) => `Decrease ${label}`,
  increase: (label: string) => `Increase ${label}`,
} as const;
