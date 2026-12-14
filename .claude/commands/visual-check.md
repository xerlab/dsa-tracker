Run a visual comparison of the built app against the reference screenshots:
1. Start the app (or the web build with the test-mode fixtures from docs/technical/testing-strategy.md §2: the prototype's sample data, fixed "now" 2026-12-07 19:42).
2. Replay the click paths in tools/capture-screenshots.py for the shots in scope ($ARGUMENTS, or all shots for the current phase), in light and dark.
3. Compare only the flyout area with the PNGs in /screenshots and report per-shot differences, using the tolerance documented in docs/progress/TECH_DECISIONS.md.
4. For each meaningful difference, either fix it or explain why it's acceptable (font anti-aliasing, WebView engine) in the phase report.
