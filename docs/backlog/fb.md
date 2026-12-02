# Facebook
Plan: `docs/plans/2026-12-02-1534-fb-1-facebook-feed.md`. FB-1…FB-3 (waves 1–2) — done, one PR.

## Next by plan
- FB-4 · 4/6 — left panel editor: list of items (add by type, duplicate, delete, drag order), item editor (text, media, author, avatar, stats, comments), click in the phone → opens and highlights the field (`data-edit` paths are already on every editable element), 🎲 stats/comments, JSON save/load.
- FB-5 · 5/6 — screen recording of the phone only (getDisplayMedia + Region Capture, MediaRecorder MP4/WebM), optional tap circles.
- FB-6 · 6/6 — smoke frames for the Facebook tab, README/SPEC/GLOSSARY. Facebook labels stay English-only (owner, 2026-12-02).

## Known gaps / follow-ups
- Phone status bar (time, battery) — not in the references (not a stage).
- Edit mode vs interaction mode toggle for FB-4 (clicks currently interact) (not a stage).
- Remove the stray test screenshots `fb3/postsheet.png`, `fb3/thanks.png` (deleting them was blocked in the session; needs the owner's OK) (not a stage).
- Visual polish from the FB-1…3 review: interests card background #f8f9fb in light theme, sound button without a circle on some video posts (not a stage).
- Header tab buttons are 32 px tall on phones, below the 44 px rule (was so before FB) (not a stage).
