# Troubleshooting
Format per entry (≤8 lines): `## <title> — <area>` / Symptom (exact error text) / Root cause / Fix / Verify / Seen.

## Smoke frames differ between two runs of the same code — testing
- Symptom: `DIFF: stories-*-t3` on an unchanged tree; comment bubbles shifted by ~1 px.
- Root cause: the bubble schedule is seeded by the slide id (`hashStr(slide.id)`), and ids come from `crypto.randomUUID()`.
- Fix: `scripts/smoke.mjs` replaces `crypto.randomUUID` and `Math.random` with repeatable versions in an init script.
- Verify: `--save` then `--compare` twice → 32/32.
- Seen: 2026-12-02
