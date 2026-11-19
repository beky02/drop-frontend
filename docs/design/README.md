# docs/design/

- `design-spec.md` — the build spec (tokens, components, screens → routes, live-room states, error mapping, corrections). **Read this first.**
- `copy/en.json`, `copy/am.json` — starter strings copied from the design (ICU-style `{placeholders}`). Keys marked `TODO(am)` need a native Amharic copywriter. These seed `packages/i18n` in F02.
- `frames/` — **add this**: export the Claude Design project "DROP — telebirr mini-app screens" (all files, both pages) into this folder. Each screen is a self-contained `.dc.html` file with its layout, inline styles and both languages; `LiveRoom.dc.html` is one component whose `view` prop renders C1–C11 and A5, `States.dc.html` renders G1–G7, `Result.dc.html` renders D2, `DesignSystem*.dc.html` are the boards. Claude Code reads them as the pixel reference. The design-spec §8 corrections win over the frames.
