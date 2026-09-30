# Repository instructions

## Project and baseline
- Adulting Life Happens (in-game title: **Adulting : LifeSim RPG**) is a browser-based Malaysian pixel-art life RPG about balancing time, Energy, money, work, relationships, and protection. It has three preset characters (Aina, Hakim, Mei), eight locations, and three browser-local save slots.
- The current local **V0.3.6 — Time, Recovery & Readability** game builds on V0.3.5 and the historical V0.3.4 baseline. Preserve existing gameplay, balance, progression, and content unless the user explicitly requests a change.
- Read `README.md`, `GAME_SPEC.md`, `ART_GUIDE.md`, `VOICE_GUIDE.md`, and `BACKLOG.md`, plus relevant code and tests, before editing. Follow their existing gameplay, visual, and writing conventions. V0.4 and later backlog items are deferred, not implicit permission to implement them.

## Source and changes
- `dist/index.html`, `dist/styles.css`, and `dist/game.js` are the editable source despite the folder name; `dist/assets/` contains runtime and original/source art. There is no bundler, build step, or required dependency installation.
- Make focused, incremental changes. Avoid unnecessary rewrites, frameworks, dependencies, broad reformatting, or removal of unused/source assets.
- Preserve save compatibility where reasonably possible: retain `adulting-life-v03-slot-1` through `adulting-life-v03-slot-3`, the V0.3 save format (`version: 3`), and migrations/defaults in `normalise()`. Add compatible defaults for new fields and regression coverage when save behavior changes.
- Preserve completed-activity outcomes and their consequences before saving/Continue so refreshing cannot reroll or erase events. Keep Life / TPD unavailable and premium-free until explicitly requested with proper benefit triggers.
- Saves are isolated by browser origin/profile. Use a consistent local address and port; test with disposable saves without overwriting the user's existing slots.

## Presentation and usability
- Maintain desktop and mobile usability. Keep all sidebar panels reachable on short desktop viewports, mobile stats and identity text readable, and modal final actions reachable with viewport scrolling and safe-area padding.
- Preserve the horizontal clock, portrait-mobile swipeable 1.5x map with attached pins, and all eight readable location cards. Keep functional controls at the top/sides and notifications inside the map's top-left, deduplicated and capped at three.
- Follow the dark, high-contrast pixel-art style with crisp nearest-neighbour sprite scaling and separate transparent character assets. Preserve scene loading fallbacks and progressive asset warming. Keep mismatched room/activity character overlays hidden until suitable poses and scene anchors are requested.
- Write like a helpful friend: useful information first, everyday English, grounded brief humour, literal buttons, and no lecturing or shaming. Preserve Malaysian context and RM currency.

## Verification
- After changes, run relevant tests. For game/source changes, run `npm run check`, or directly run `node --check dist/game.js`, `node --check scripts/serve.mjs`, and `node tests/game-smoke.cjs` from the repository root (Node.js 18+).
- Verify the game still launches after changes: run `node scripts/serve.mjs` (or `npm start`) and open `http://127.0.0.1:5173/`. Check the menu, starting/loading a disposable game, and the changed flow. For UI changes, check desktop and portrait mobile, including modal scrolling and map controls.
- The smoke suite uses a fake DOM and checks some HTML/CSS patterns; passing it does not replace browser launch and usability checks. Report any checks that could not be completed.

## Publishing and Git
- Do not modify or deploy the live ChatGPT Site unless the user explicitly requests it. `.openai/hosting.json` identifies the existing live Site; preserve it unless explicitly asked to change it. Local serving and tests do not deploy.
- Do not commit or push unless the user explicitly asks. Preserve unrelated local changes.
