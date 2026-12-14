Verify the current phase before closing it:
1. For every exit criterion in its ROADMAP.md section, collect evidence (test output, CI result, screenshot diff, measurement). Mark any criterion without evidence as NOT MET.
2. Run the full test suite and `python3 tools/check-tracker.py`; every tracker row for this phase must be Done, Blocked (Q-n) or Deferred (approved).
3. For UI phases, run the visual regression against /screenshots (light and dark, flyout area only) and list the diffs.
4. Fill docs/progress/PHASE-<n>.md from PHASE_REPORT_TEMPLATE.md, including an honest "Not verified" section.
5. Update STATUS.md. If something is NOT MET, fix it before moving on, unless it's blocked by a question.
