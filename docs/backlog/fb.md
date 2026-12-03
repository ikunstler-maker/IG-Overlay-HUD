# Facebook
Plan: `docs/plans/2026-12-02-1534-fb-1-facebook-feed.md`. FB-1…FB-3 (waves 1–2) — done, one PR.

## Next by plan
- FB-4 · 4/6 — done (edit/view mode, items list, item editor, click-to-field, JSON).
- FB-5 · 5/6 — done (phone-only screen recording, MP4 H.264 or WebM, tap circles).
- FB-6 · 6/6 — done (9 Facebook frames + EN/UK panel text in smoke; docs). Facebook labels stay English-only.

- FB-8…FB-10 (2026-12-03, one PR, plan `docs/plans/2026-12-03-1458-fb-8-media-framing.md`): done — framing for every photo/video/avatar/sticker (zoom, position, fill / fit width / fit height; drag and wheel in Edit mode, sliders in the panel); drop a file exactly where it should go; Ctrl+C / Ctrl+V of media where the mouse is. Also fixed: the feed was not restored after a page reload.
- FB-11…FB-14 (2026-12-03, one PR, plan `docs/plans/2026-12-03-1852-fb-11-profile-page.md`): done — profile page screen (cover, avatar with story ring, name, followers / following / posts, category, buttons, tabs All / Photos / Reels / Mentions, Details, Contact info, own posts), compact top bar on scroll, Feed / Profile switch, everything click-to-edit, own posts list. Tap circles in recordings are off by default (owner's request).
- FB-15…FB-16 (2026-12-03, one PR, plan `docs/plans/2026-12-03-1910-fb-15-feed-to-profile.md`): done — a feed post can be marked «Author is the profile page»; in View mode its name / picture open the profile with a slide-in, ‹ returns to the same feed position.
- Several different profiles, each with its own page (not a stage yet, ask the owner first).

## Known gaps / follow-ups
- Framing for Reels/Stories (Instagram) clips: only Fill / Fit today; zoom and position there would be a separate stage.
- FB-7 (not a stage, 2026-12-02): done — status bar option, light interests card background, plain sound icon on single video posts, 44 px header buttons on phones, list: no re-render when nothing changed, keyboard focus kept after ↑/↓/duplicate, drag auto-scrolls the panel, 44×44 row buttons on phones; feed videos keep playing while you type; bigger phone while recording.
- Recording at a fixed 1080×2340 is not possible with tab recording: the video has as many pixels as the phone on screen. Workaround: full screen (F11) before recording. A true fixed-size export would need drawing the DOM feed into a canvas frame by frame (large separate stage, ask the owner first).
