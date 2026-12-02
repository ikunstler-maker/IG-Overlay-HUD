# Presets
Plan: `docs/plans/2026-12-02-2117-preset-1-saved-presets.md`. PRESET-1…PRESET-4 — done, one PR.

## Done
- PRESET-1 · 1/4 — storage: settings + files in IndexedDB `overlay-studio-presets` (stores `meta`, `data`), `navigator.storage.persist()` on the first save.
- PRESET-2 · 2/4 — «My presets» section at the top of the Reels/Stories panel and the Facebook panel: save, open, update, rename, delete; thumbnail, size, date.
- PRESET-3 · 3/4 — one-file `.ospreset` export/import (magic + header JSON + file bytes). Old JSON buttons stay.
- PRESET-4 · 4/4 — smoke check (save → open → file round trip → damaged file refused), docs.

## Known gaps / follow-ups
- Presets live only in this browser profile; clearing site data removes them. Advice in the panel: keep important ones as files.
- A Reels/Stories preset keeps the clips of one tab (the one open when saving).
