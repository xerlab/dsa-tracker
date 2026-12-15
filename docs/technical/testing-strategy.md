# Testing and validation strategy [RECOMMENDED]

The goal: behaviour matches the PRD acceptance criteria, visuals match the reference screenshots, and timing and data are never wrong.

## 1. Layers

| Layer | Tool | What | Gate |
|---|---|---|---|
| **Importer** | Vitest or pytest | The totals in `data-model.md` §1.1 reproduce exactly (205/177/162/167/147/144/156; 1,146 unique; 261 untagged; 249 videos (H-7); judge counts); no invented topics | CI blocking |
| **Core domain** | Vitest + property tests (fast-check) | The state machine transitions and guards (`state-management.md` §2); undo as a compensating event; status derivation (accept beats a later deferral); done counts unique per problem; interval maths across pause, suspend, reboot and midnight; challenge pace (BR-11…13); history thresholds | CI blocking, ≥90% branch coverage on `core` |
| **Persistence** | Rust tests + integration | Migrations up from every version; crash mid-transaction; heartbeat recovery (≤1 s loss); backup rotation | CI blocking |
| **UI components** | Vitest + Testing Library | Every component state in `components.md` (rest, hover, selected, disabled, focus) | CI blocking |
| **Visual regression** | Playwright on the web build with **fixture data equal to the prototype's sample data and a fixed date of 7 Dec 2026** | Each screen and state in `/screenshots` (light and dark), at 640 px flyout width. Compare with a small tolerance (fonts may anti-alias differently); review diffs by eye. | CI blocking after the first baseline sign-off |
| **Accessibility** | axe-core in Playwright + manual keyboard pass | No serious violations; every control reachable; visible focus; names on icon buttons; contrast AA in both themes | CI warning; release blocking |
| **E2E (real shell)** | WebdriverIO + `tauri-driver` on Windows and Linux | Tray → flyout, start (URL opened: stub the opener), accept, defer, reset, settings persistence across restart, kill-and-recover | Nightly; release blocking |
| **Packaging** | Scripts + manual | MSIX install, launch, upgrade (data kept) and uninstall; WACK passes; autostart toggle; toast appears; AppImage, deb and rpm install and run on the Linux matrix | Release blocking |
| **Soak** | Manual or automated | 8 h running attempt: drift < 1 s/h, memory flat, CPU ≈ 0 when hidden | Release blocking |

## 2. Fixture parity with the prototype
To compare with the screenshots, the production app needs a **test mode** (build flag only, never in Store builds) that:
- loads `prototype/src/data/history.ts`-equivalent history,
- uses the 3-problem plan and the 3 C1 lesson videos,
- seeds the two challenges, and
- fixes "now" to 2026-12-07 19:42 local time.
`tools/capture-screenshots.py` shows the exact click paths used for every reference screenshot. Mirror them in Playwright.

## 3. Acceptance
A feature is done when:
1. its PRD acceptance criteria (AC-x) pass as automated tests where feasible;
2. its screens match the reference screenshots in both themes;
3. it works on Windows and on at least one Linux desktop from the matrix; and
4. `docs/` is updated if anything changed.

## 4. Manual review checklist (per release)
- [ ] Every flow UF-1 … UF-10 performed on Windows 11 and Ubuntu (GNOME Wayland).
- [ ] Edge cases EC-1…EC-22 spot-checked (especially sleep, crash, midnight).
- [ ] Both themes; reduced motion; 100%, 125%, 150% and 200% display scaling.
- [ ] Copy matches the prototype strings.
- [ ] No mock data or test harness in release builds.
