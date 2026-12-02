---
paths:
  - "index.html"
  - "styles.css"
  - "js/**"
---
# UI rule (single-file app)
- Reuse existing helpers and CSS classes; grep for a similar control before adding a new one.
- Canvas drawing only inside `draw*()` functions called from `renderFrame()` (`js/render.js`, `js/reels.js`, `js/stories.js`, `js/stickers.js`); preview and export must match.
- Every new visible string goes into `UI_STRINGS` (EN + UK) or `LOCALES` (all 6 languages); check Arabic RTL.
- Colours and sizes for the settings window via existing CSS variables, no new hex for chrome.
- No page-level sideways scroll at 390 px; the header never wraps into a broken second row.
- Phone controls ≥ 44 px.
- Before the PR: `/ui-audit`.
