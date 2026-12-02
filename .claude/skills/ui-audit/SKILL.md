---
name: ui-audit
description: UI self-check before a pull request that changes the screen — open index.html at 390 px and 1280 px, check the changed parts, list what was checked in the PR. Use before marking a UI PR ready, or when the owner asks to check a screen.
---

# /ui-audit
Rules: `.claude/rules/ui.md`.

1. Serve the repo (`python3 -m http.server 8000`) and open it with Playwright at 390×844 and 1280×800; `colorScheme` light and dark if the change touches colours.
2. No console errors; no page-level sideways scroll (`document.documentElement.scrollWidth <= innerWidth`); header on one row; controls ≥ 44 px on the phone.
3. Switch the settings window EN/UK and at least one Instagram language incl. Arabic if text changed.
4. If drawing changed: preview frame and an exported frame look the same.
5. Screenshots at scale 1 for yourself; send the owner phone + computer shots of the changed screen in the report.
6. Add the «UI check» section to the PR: sizes checked, what was fixed.
