# Questions for the product owner

Add a question here only for the items in `STARTER_PROMPT.md` §5. Keep working on anything that isn't blocked.
The product owner answers inline under **Answer**. On the next session, apply the answer, move it to `docs/product/decision-log.md`, and set the status to Resolved.

| Q | Status | Blocks |
|---|---|---|
| Q-1 · GitHub repository and CI | Open | P0.6 hosted CI (local runs continue) |
| Q-2 · Linux test machine | Open | every [U] verification (Phases 0, 5, 8, 10) |
| Q-3 · Sheet data vs documented facts | Answered 2026-12-15 | final values of FR-3 "easier" kind, video count (213 vs 249), adhoc 157 vs 158; catalog work continues with the documented values |
| Q-4 · A session left open on an earlier day | Answered 2026-12-15 | nothing; G-12 is built as written |
| Q-5 · Where the launch-at-login switch goes | Answered 2026-12-15 | the switch's placement (FR-77); the platform seam is built |
| Q-6 · The habit start time (OQ-25, EC-22) | Answered 2026-12-15 | EC-22 and the start-time behaviour; the reminder works |
| Q-7 · Notifications and their copy (OQ-26) | Answered 2026-12-15 | final reminder copy and click action; the reminder works with placeholder copy |
| Q-8 · Accessibility findings from approved design values | Answered 2026-12-15 | a fully clean axe run (contrast of `--faint`, rose chip, 14 px cells) |
| Q-9 · Telling the user the database was restored | Answered 2026-12-15 | nothing; recovery works and is logged |
| Q-10 · Release identity, signing, Store reservation, icons, install test machine | Open | Store submission (P10.4); MSIX install/upgrade/uninstall tests and WACK (P10.1, P10.3) |

---

## Q-1 · Create a GitHub repository and push, for CI on Windows and Ubuntu
- **Status:** Open
- **Raised:** 2026-12-14, phase 0
- **Blocks:** P0.6 (hosted CI). Unblocked work continues: the workflow file is written and the same jobs run locally on Windows.
- **2026-12-15:** the product owner said "not now" to creating a repository; everything stays local. The workflow also has a `packages` job (Linux .deb/AppImage/.rpm with content checks, Windows installer) ready for when a repository exists.
- **Context:** The roadmap wants CI on `windows-latest` and `ubuntu-22.04` (lint, typecheck, tests, `tauri build`). Creating a remote repository and pushing is an external action, so it needs your permission. `gh` is installed on this machine.
- **Options:**
  1. I create a **private** GitHub repository under your account (name e.g. `dsa-tracker`) with `gh repo create --private`, push `main`, and keep pushing after each phase.
  2. You create the repository yourself and give me its URL; I add it as `origin` and push.
  3. No remote for now; I keep running the jobs locally (Windows only — Ubuntu stays unverified).
- **Recommendation:** Option 1 (private). It's the only way to get Ubuntu builds and tests without a Linux machine (see Q-2).
- **Answer:** _(product owner)_

## Q-2 · A Linux environment for [U] checks
- **Status:** Open
- **Raised:** 2026-12-14, phase 0
- **Blocks:** Ubuntu verification of the skeleton (P0.8) and later Linux tray/placement/notification/packaging checks. Nothing else.
- **2026-12-15:** the product owner chose GitHub's Ubuntu runner for Linux builds, tests and packages. That needs the repository of Q-1, which is on hold, so Linux stays unverified for now. A check on a real Linux desktop (tray, placement, notifications) stays open either way.
- **Context:** This Windows 10 machine has no WSL distribution and no Linux VM. Installing WSL needs admin rights and may need a reboot.
- **Options:**
  1. You run `wsl --install -d Ubuntu-24.04` (admin PowerShell, then reboot). I can then build, run unit/visual/e2e tests and the app under WSLg (tray/placement there are not representative, so those stay [H]).
  2. Rely on GitHub Actions ubuntu runners (needs Q-1) for builds and tests, and on you for real-desktop checks with steps I write.
  3. Both.
- **Recommendation:** Option 3 — CI for automated coverage, WSL for quick local Linux debugging; real GNOME/KDE checks stay with you.
- **Answer:** _(product owner)_

## Q-3 · The sheet disagrees with three documented facts
- **Status:** Answered 2026-12-15
- **Raised:** 2026-12-14, phase 1
- **Blocks:** the final values of three facts. Nothing is blocked: the importer uses the documented rules, `expected-facts.json` keeps the documented numbers, and each difference is listed there under `pendingDeltas` with its rows. Rows are written `tab:row` (1-based worksheet rows).
- **Context and options:**
  - **(a) Which colour means "easier problem" (FR-3, changes the `easier` count).** `data-model.md` §1.1 maps `FFD9EAD3` (green) to *easier* and says to ignore `FF00FF00`. The sheet's own legend (Info tab, rows 59–62) says: white = Codeforces problem, `FFEAD1DC` = basic knowledge, `FFD5A6BD` = harder knowledge, and **`FF00FF00` (bright green) = "easier level than the current sheet page"**, with the example CF518-D2-B (C1:24). The rows agree with the legend: the 67 `FF00FF00` rows are Div2-B problems placed in C1–D3 (C1:23 CF437-D2-B, C1:24 CF518-D2-B, C1:29, C1:30, C1:50, C1:65 …; C1 17 · C2 12 · D1 18 · D2 10 · D3 10). The 90 `FFD9EAD3` rows are Div2-A problems in levels A (68) and B (22) (A:11 CF677-D2-A, A:12, A:16, A:17 …), which the legend does not mention.
    1. Keep the documented mapping: `FFD9EAD3` → easier (90 rows), ignore `FF00FF00`.
    2. Follow the legend: `FF00FF00` → easier (67 rows), `FFD9EAD3` has no meaning.
    3. Both colours → easier (157 rows).
    - **Recommendation:** option 2, because it is the sheet author's own definition. Until you answer, option 1 (documented) is built. The raw fill is stored on every placement, so switching is a one-line change plus a re-import.
  - **(b) Rows with a video solution: 213 documented, 249 in the sheet.** 213 rows carry the video as a `HYPERLINK()` formula (exactly the documented number). 36 more carry a YouTube link as a plain cell hyperlink, which the prototype extraction did not read: A:11, A:12, A:134, A:135, A:137–141, A:143, A:146–149, A:154, A:156–163, A:165, A:168, A:249, A:250 (column 13, "Eng Mohamed Ayman" and similar), B:44, B:75, B:85, B:108, B:109, B:112, B:113, B:118, C1:126.
    1. Show all 249 videos.
    2. Show only the 213 documented ones.
    - **Recommendation:** option 1; these are real solution videos on real rows. Until you answer, the catalog keeps all 249 with `videoSource: "formula" | "hyperlink"`, and the UI (Phase 4+) will show only `formula` videos.
  - **(c) Family `adhoc`: 157 documented, 158 in the sheet.** The documented family buckets add up to 1,157, but the documented row total is 1,158. The importer's per-row family is identical to the prototype extraction for all 1,158 rows, and only `adhoc` differs. This looks like a typo in the doc.
    - **Recommendation:** correct the doc to 158.
  - **Recorded, no decision needed (G-3 applied as written):** B:109 "OR in Matrix" has "Video Solution - Eng Mohamed Khaled" in its code cell (kept as a problem, judge Other). 16 rows without a code carry YouTube links that are not labelled "Watch" (B:5 "Study STL", B:18, B:56, B:57, C1:68, D1:92, D1:114, D1:134, D1:145, D2:3, D2:32, D2:113, D2:114, D2:131, D2:136, D3:3). They are not lesson videos under G-3's label rule and are listed in the catalog's `notes`. Lesson videos: 63 in 35 groups (the documented 35 headings).
- **Answer:** "Go with your recommendations." Built as H-7: (a) option 2, `FF00FF00` → easier (67 rows); (b) option 1, all 249 videos; (c) the doc now says adhoc 158. The catalog was re-imported; `expected-facts.json` has no pending deltas left.

---

## Q-4 · Should a session left open on an earlier day still count on today's card?
- **Status:** Answered 2026-12-15
- **Raised:** 2026-12-14, phase 6
- **Blocks:** nothing. G-12 is built as written.
- **Context:** G-12 (provisional) says a session starts at the first action that records time or an acceptance, may cross midnight, and ends only by its configured condition, with no idle detection. So if yesterday's session stopped before its end condition (for example 61 of 90 minutes), it is still open the next day. The card's session time then shows 1:01:00 before anything is done today, and today's first problem joins that session. Phase 6's whole-flyout comparison hit this: the prototype always starts a day with 0:00:00, because its simulator has no past days.
- **Options:**
  1. Keep G-12 as written: a session ends only by its condition.
  2. Also end an open session when the local day changes (or when the day's plan rolls over), and fire the session-ended event (G-16).
  3. Also end it after a long gap with nothing running, for example 4 h. This is a form of idle detection, which G-12 rules out.
- **Recommendation:** option 2. It matches "today's plan" and the daily habit, it involves no idle detection, and the session-ended event already exists. It is a one-rule change in `Tracker` (check at plan rollover).
- **Answer:** "Practice session should be set with count down, and if he chose to use stopwatch when day ends it should stop and reset." Built as H-1: a session with its own end (time or problem count) keeps counting across midnight; an open-ended session ends at the day change, a running timer pauses, and the next session starts from 0.

---

## Q-5 · Where does the "Launch at login" switch go?
- **Status:** Answered 2026-12-15
- **Raised:** 2026-12-14, phase 7
- **Blocks:** the user-facing opt-in for G-6 only; launch at login stays off, as G-6 requires by default.
- **Context:** G-6 (provisional) says launch at login is off by default, with an explicit opt-in through the platform adapter. The adapter is built (Phase 5: HKCU Run, XDG autostart; MSIX StartupTask in Phase 10). But the approved Settings design (shots 50–59, prototype `Settings.tsx`) has no such switch, and adding a row would change an approved screen. Without an entry point, nobody can opt in.
- **Options:**
  1. A row in Settings → Daily habit, under "Start the session timer by itself": "Open DSA Tracker when I sign in" with a Switch (it serves the habit).
  2. A row in Settings → Appearance (general app behaviour).
  3. A checkable item in the tray menu ("Start at sign-in").
  4. Keep it off with no entry point for now.
- **Recommendation:** option 1. It sits with the habit it serves, and uses the existing SettingRow + Switch with no new component. It needs a design ruling because it changes an approved screen.
- **Answer:** "I will leave it to you." Built as H-2: option 1, a row in Settings › Daily habit ("Open DSA Tracker when I sign in"), off by default, not dimmed with the habit.

---

## Q-6 · What happens at the habit start time? (OQ-25, EC-22)
- **Status:** Answered 2026-12-15
- **Raised:** 2026-12-14, phase 8
- **Blocks:** EC-22, and the "Start the session timer by itself" setting (stored, no effect). The reminder before the start works.
- **Context:** The Daily habit settings exist (FR-71) and the reminder N minutes before now fires (FR-81). OQ-25 leaves open what the app does at the start time itself: the "Start at" hint says "The tray opens and the session is ready at this time", and the "Start the session timer by itself" switch implies a timer starts. Starting a timer without a click would record time the user didn't ask for, and opening the flyout steals focus. EC-22 asks what happens if an attempt is already running then, and nothing defines a missed day.
- **Options:**
  1. **Open the flyout at the start time, and nothing else.** The session timer starts only on ▶. The auto-start switch is removed or hidden.
  2. **Open the flyout and start a session at the start time when auto-start is on.** No problem attempt starts. If an attempt is already running (EC-22), do nothing. A missed day is just missed.
  3. **No action at the start time.** The reminder is the habit's only behaviour, and the hint and the auto-start switch are reworded or removed.
- **Recommendation:** option 2. It matches the existing hint and switch, never records problem time on its own, and leaves a running attempt alone. It needs your ruling because it adds behaviour.
- **Answer:** "Make it customizable in settings by user and default at 7 AM." Built as H-3: the start time stays editable; the default is now 7:00 AM; at the start time the flyout opens. Follow-up answered the same day ("go with your recommendations"): nothing starts by itself; the auto-start row is removed.

---

## Q-7 · Which notifications ship, and what do they say? (OQ-26)
- **Status:** Answered 2026-12-15
- **Raised:** 2026-12-14, phase 8
- **Blocks:** final copy and any notification beyond the habit reminder. The reminder works with placeholder copy.
- **Context:**
  - The concept lists four candidates: countdown reached, accepted submission detected, daily target met, and a practice reminder. Only the reminder has a setting (FR-81), so it is the only one built. It is silent, and Focus Assist / Do not disturb applies.
  - The copy is not designed. The placeholder is the app name as the title and "Practice starts at 8:00 PM." as the body.
  - Clicking the notification does nothing yet.
  - With the accepted defaults (habit on, remind 10 min, Sat–Thu), a fresh install reminds at 7:50 PM on its first habit day without the user setting anything. It only does so while the app is running, and launch at login is off (G-6).
- **Options:**
  1. Ship only the habit reminder, with copy you provide. Clicking it opens the flyout.
  2. Also notify when the countdown is reached while the flyout is hidden (the tray tooltip already shows the overtime).
  3. Also notify when the daily target is met.
- **Recommendation:** option 1 for the MVP, plus a ruling on the copy and on whether the reminder is on by default. Countdown-reached duplicates the tray tooltip, and the concept asks to interrupt rarely.
- **Answer:** "In built-in Windows notifications." Built as H-4: the reminder stays a native toast, silent; clicking it opens the flyout. The copy stays "Practice starts at <time>." under the app name.

---

## Q-8 · Accessibility findings that come from approved design values
- **Status:** Answered 2026-12-15
- **Raised:** 2026-12-14, phase 9
- **Blocks:** a fully clean axe run (NFR-7). Nothing else; the findings are listed in `tools/visual/a11y.spec.ts` and the run fails on anything new.
- **Context:** axe (WCAG 2.2 AA) over the real app in both themes and engines finds only three kinds of problem not caused by code. All three use values copied exactly from the prototype:
  1. **Text contrast of `--faint`.** It measures 2.6:1 on white in light and 2.86:1 on `#171c25` in dark, against the 4.5:1 required. It's used for the info line's resting text (`.infoRest`), the clock's hundredths digits, and the "Due …" hint in the new-challenge form.
  2. **The rose pace chip** ("Behind") in light. It measures 4.48:1 (`#b4466e` on `#fbeaf1`), just under 4.5:1.
  3. **Target size.** CLAUDE.md §4 asks for targets of at least 24 px, while §5 fixes the clickable grid cells at 14 px with a 2 px gap, and the ring's ✓ badge at 20 px. WCAG 2.5.8 fails both because neighbouring cells are too close.
- **Options:**
  1. Keep the design as it is and accept these findings. The hundredths and the hints are secondary text, and the grid has the topic list and the arrow keys as alternatives.
  2. Darken `--faint` for text only, for example a new `--faint-text` at about 4.5:1, and nudge the rose chip colour. Grid sizes stay.
  3. Also enlarge the hit area of the cells invisibly. This isn't possible with a 2 px gap without overlapping neighbours.
- **Recommendation:** option 2 for the contrast (a token change, the layout stays the same), and option 1 for the target sizes.
- **Answer:** "Accept them as designed." Recorded as H-5; the axe allowlist in `tools/visual/a11y.spec.ts` is final.

---

## Q-9 · Telling the user that the database was restored
- **Status:** Answered 2026-12-15
- **Raised:** 2026-12-14, phase 9
- **Blocks:** nothing; the recovery works, and it is only logged for now (`// OPEN: Q-9` in `lib.rs`).
- **Context:** If the database file is damaged at launch, the app now keeps the damaged file beside it (`dsa-tracker.corrupt-<time>.sqlite3`, never deleted), and restores the newest daily backup that passes an integrity check. If none passes, it starts empty. The user can lose up to a day of history, and nothing tells them. No screen or copy is designed for this.
- **Options:**
  1. A one-time notification after launch, such as "Your data was restored from the backup of <date>."
  2. A line in Settings › Appearance (or a future About section) that shows the last recovery.
  3. Logged only (as now).
- **Recommendation:** option 1, with your copy. It's the only signal the user would notice, and it fires at most once.
- **Answer:** "In settings." Built as H-6: Settings › Appearance › "Your data" after a recovery.

---

## Q-10 · Release identity, signing, Store reservation, icons, and an install test machine
- **Status:** Open
- **Raised:** 2026-12-14, phase 10
- **Blocks:**
  - a submittable Store package (P10.4);
  - the MSIX install, upgrade and uninstall tests and the WACK run (P10.1, P10.3).

  The unsigned MSIX builds and validates, and work continues with the development identity (G-17).
- **Context:**
  - `tools/release/pack-msix.ps1` builds an unsigned MSIX from the release binary. The manifest (`apps/desktop/msix/AppxManifest.xml`) uses placeholders:
    - Name `DSATracker.Development`;
    - Publisher `CN=DSA Tracker Development`;
    - ~~the neutral placeholder icons~~: the app icon is decided (H-15, 2026-12-15).
  - A Store package needs the values Partner Center assigns when the name is reserved. Microsoft signs Store uploads; a sideloaded package must be signed with a code-signing certificate.
  - This machine has Developer Mode off and no administrator rights. Installing an MSIX (signed with a trusted test certificate, or registered loose in Developer Mode) and running the App Certification Kit both need one of these. So the install, upgrade and uninstall checks and WACK haven't run.
- **Options:**
  1. You reserve the name in Partner Center and send the Identity Name, Publisher and PublisherDisplayName. (The icon is done: H-15.) For testing, you run `pack-msix.ps1` and WACK on an admin machine, or enable Developer Mode here.
  2. Keep the development identity for now. You provide a test machine or VM with administrator rights, where a self-signed test certificate may be trusted, so I can run install/upgrade/uninstall and WACK.
  3. Ship direct-download builds first (signed MSIX or MSI) with a purchased code-signing certificate.
- **Recommendation:** option 1 for the release itself, plus a test VM (option 2) so the install tests and WACK become repeatable.
- **Answer:** _(product owner)_
- **Progress (2026-12-15):** bundle id decided as `com.dsatracker.app` (H-8). The product owner is creating the Partner Center product; `pack-msix.ps1 -IdentityName -Publisher -PublisherDisplayName` builds the Store package from its identity (docs/release/WINDOWS.md). Still open: icons, signing for the `.exe` installer (optional), the install test machine.

---

<!-- Template (copy for each question)
## Q-1 · <short title>
- **Status:** Open
- **Raised:** <date>, phase <n>
- **Blocks:** <tasks or tracker IDs>; unblocked work continues
- **Context:** <what you found; data rows or screenshots if relevant>
- **Options:**
  1. …
  2. …
- **Recommendation:** <option and why>
- **Answer:** _(product owner)_
-->
