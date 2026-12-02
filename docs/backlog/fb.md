# Facebook
Plan: `docs/plans/2026-12-02-1534-fb-1-facebook-feed.md`. FB-1…FB-3 (waves 1–2) — done, one PR.

## Next by plan
- FB-4 · 4/6 — done (edit/view mode, items list, item editor, click-to-field, JSON).
- FB-5 · 5/6 — done (phone-only screen recording, MP4 H.264 or WebM, tap circles).
- FB-6 · 6/6 — done (9 Facebook frames + EN/UK panel text in smoke; docs). Facebook labels stay English-only.

## Known gaps / follow-ups
- FB-7 (not a stage, 2026-12-02): done — status bar option, light interests card background, plain sound icon on single video posts, 44 px header buttons on phones, list: no re-render when nothing changed, keyboard focus kept after ↑/↓/duplicate, drag auto-scrolls the panel, 44×44 row buttons on phones; feed videos keep playing while you type; bigger phone while recording.
- Recording at a fixed 1080×2340 is not possible with tab recording: the video has as many pixels as the phone on screen. Workaround: full screen (F11) before recording. A true fixed-size export would need drawing the DOM feed into a canvas frame by frame (large separate stage, ask the owner first).
