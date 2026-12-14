# Questions for the product owner

Add a question here only for the items in `STARTER_PROMPT.md` §5. Keep working on anything that isn't blocked.
The product owner answers inline under **Answer**. On the next session, apply the answer, move it to `docs/product/decision-log.md`, and set the status to Resolved.

| Q | Status | Blocks |
|---|---|---|
| Q-1 · GitHub repository and CI | Open | P0.6 hosted CI (local runs continue) |
| Q-2 · Linux test machine | Open | every [U] verification (Phases 0, 5, 8, 10) |

---

## Q-1 · Create a GitHub repository and push, for CI on Windows and Ubuntu
- **Status:** Open
- **Raised:** 2026-12-14, phase 0
- **Blocks:** P0.6 (hosted CI). Unblocked work continues: the workflow file is written and the same jobs run locally on Windows.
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
- **Context:** This Windows 10 machine has no WSL distribution and no Linux VM. Installing WSL needs admin rights and may need a reboot.
- **Options:**
  1. You run `wsl --install -d Ubuntu-24.04` (admin PowerShell, then reboot). I can then build, run unit/visual/e2e tests and the app under WSLg (tray/placement there are not representative, so those stay [H]).
  2. Rely on GitHub Actions ubuntu runners (needs Q-1) for builds and tests, and on you for real-desktop checks with steps I write.
  3. Both.
- **Recommendation:** Option 3 — CI for automated coverage, WSL for quick local Linux debugging; real GNOME/KDE checks stay with you.
- **Answer:** _(product owner)_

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
