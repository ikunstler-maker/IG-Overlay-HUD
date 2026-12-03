# Troubleshooting
Format per entry (≤8 lines): `## <title> — <area>` / Symptom (exact error text) / Root cause / Fix / Verify / Seen.

## Smoke frames differ between two runs of the same code — testing
- Symptom: `DIFF: stories-*-t3` on an unchanged tree; comment bubbles shifted by ~1 px.
- Root cause: the bubble schedule is seeded by the slide id (`hashStr(slide.id)`), and ids come from `crypto.randomUUID()`.
- Fix: `scripts/smoke.mjs` replaces `crypto.randomUUID` and `Math.random` with repeatable versions in an init script.
- Verify: `--save` then `--compare` twice → 32/32.
- Seen: 2026-12-02

## Facebook phone disappears (display: none) — Facebook tab
- Symptom: the phone holder has a size but `#fbPhone` is 0×0; computed `display: none`.
- Root cause: `refreshControls()` in `js/settings-ui.js` hides every element with a `data-mode` attribute that is not the current Reels/Stories mode.
- Fix: never use `data-mode`, `data-bind`, `data-show-if`, `data-i18n*`, `data-clip`, `data-act` for Facebook-panel markup; the phone uses `data-fbmode`, panels use `data-fbl-*` / `data-fbe-*`.
- Seen: 2026-12-02 (FB-4)

## Facebook smoke frames differ by a few pixels between runs — testing
- Symptom: `DIFF: fb-dark-bottom` on an unchanged tree; 2×2 px anti-aliasing change on an icon.
- Root cause: the phone is scaled with a fractional `transform: scale()` when the window is short; animated demo SVGs move.
- Fix: the smoke test sets the viewport to 1280×1100 (phone at scale 1) and calls `OverlayFb.setStaticScenes(true)`.
- Verify: `--save` then `--compare` three times → 43/43.
- Seen: 2026-12-02 (FB-6)

## Smoke fails with ERR_TUNNEL_CONNECTION_FAILED for mediabunny — testing
- Symptom: `console: Failed to load resource: net::ERR_TUNNEL_CONNECTION_FAILED https://cdn.jsdelivr.net/npm/mediabunny@…`.
- Root cause: jsDelivr is blocked in the cloud session.
- Fix: `npm i mediabunny@1.59.1 @mediabunny/aac-encoder@1.59.1` in a scratch folder and run smoke with `--deps <that>/node_modules`.
- Seen: 2026-12-02

## Facebook feed resets to the demo after a page reload
- Symptom: edits in the Facebook tab survive tab switches but a reload shows the demo feed; localStorage `overlay-studio:fb` still has the data.
- Cause: `export let fbState = load()` ran above the `const` helpers used by `normalizeFb()` (temporal dead zone), the error was swallowed by `try/catch` → `DEFAULT_FB()`.
- Fix (FB-8): `load()` is called after the normalisation helpers. Keep it there; helpers that fb-state calls at load time from other modules must be function declarations (see `normCrop` in `js/fb-crop.js`).
