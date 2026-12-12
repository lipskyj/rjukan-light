# Round 8: rules every builder follows (2026-11-30)

Project: Rjukan light, a 3D learning game about light for ages 10-12, Hebrew, school Chromebooks (1366x768 first, then 1920x1080; never phones). Owner Jonatan wants learning by playing, photo-real and crafted, no bare code shapes. Repo `C:\Dev\rjukan-light` (Vite 8, three 0.186.1, GSAP 3.12.5). Node: `C:\Users\user\AMIT-Tools\node`. Open mode: `?open=1&fresh=1&intro=0`.

Read first, only what you need: `docs/round6-brief.md` (top section), `docs/open-world-plan.md` sections "Round 6A" to the end (what round 6 built, where, and the tools it used: `tools/r6a-views.mjs`, `qa/r6x/views.mjs`, `qa/r6y/shots.mjs`, `tools/screen-check.mjs`, `tools/play-open-day.mjs` routes, `tools/serve.mjs`). The design audit is `docs/design-audit_2026-11-29.md` (finding numbers below refer to it); its evidence pictures are in `C:\Dev\_rjukan-frozen3\qa\design-audit\`.

Rules:
- Quota only, never paid credits or paid services. No sound: every browser headless with `--mute-audio`; never open the game in a visible browser or the app's browser pane.
- Snapshot of the source before this round: `_pre-r8a/` (do not edit it). The reference build is `C:\Dev\_rjukan-frozen5\dist` (read-only; never edit anything under `C:\Dev\_rjukan-frozen*`).
- Other builders work in the same `src/` at the same time. Edit ONLY the files your brief gives you. A small, marked hook in a shared file is allowed when your brief says so: keep it to a few lines, mark it with a comment `// R8<letter>` and re-read the file right before each edit (another builder may have just changed it). Never reformat or rewrite a shared file.
- Your own static build and port: `npx vite build --outDir <your dist>` then serve it on your port (`node tools/serve.mjs` or the way round 6 did). If the build breaks in a file you do not own, wait a minute and build again; if it stays broken, note it and test with your own file swapped into a copy.
- Build in thin slices: one change, build, look, then the next.
- Look at your own screenshots at 1366x768 (half scale is fine) before and after each change, from the views a child really sees. Save them as `qa/r8<letter>/<view>-before.png` / `-after.png`. Measure what you can (pixel sizes, colours, positions) instead of guessing.
- Frame rate must stay within 5% of frozen5 (`tools/r6a-fps.mjs`, low tier, capped).
- Do not change the learning logic, the light rule (where light lands, spot sizes, heights, the sun, mirrors, collisions, checks) or the texts' meaning. New Hebrew lines go into `content/rjukan.content.json` under `open.day.r8<letter>.*` as drafts.
- At the end run, on your own build at 1366x768, the routes your brief names (`tools/play-open-day.mjs`) and `tools/screen-check.mjs`; report pass counts.
- Write your notes to `docs/r8/<letter>.md` (not to open-world-plan.md): per item what changed, files, before/after picture names, checks with numbers, and what is NOT done or NOT verified. Plain English, short.
- Your final message: a short list per item (done / partly / not done, one line each), the checks with numbers, and anything that blocks. No long prose.
