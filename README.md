# Adulting : LifeSim RPG — local V0.3.6 — Time, Recovery & Readability

The original published game, recovered from Sites source commit
`b3d1bb46f2720cb8b35eafde1edbde2abe215b1c` (Sites version 9).
That recovered V0.3.4 release remains the historical baseline. V0.3.5 adds Balance & Clarity locally: repetition rules, predictable pay, lightweight relationships, nighttime Home choices, and visible earning power/stat effects. V0.3.6 adds readable results, shared caffeine recovery, mandatory sleep, online banking and slower new relationships. See `ROADMAP.md` for the handoff and `V036_IMPLEMENTATION.md` for fixes, migration, diagnostics and verification.

## Run locally

Install Node.js 18 or newer, then run from this folder:

```sh
node scripts/serve.mjs
```

Open **http://127.0.0.1:5173/**. No dependency installation or build is needed.
If npm is installed, `npm start` and `npm run dev` do the same thing; refresh the browser after editing files.
Stop the server with Ctrl+C. The migration shell had Node available but no npm command.
An optional `PORT` environment variable changes the port.

## Files and checks

- `dist/index.html`, `dist/styles.css`, `dist/game.js`: editable original game source. Despite the folder name, these are the source files; no bundler generates them.
- `dist/assets/`: all 21 original images, including unused/source art.
- `tests/game-smoke.cjs`: simulation regression checks; run `npm test`.
- `tests/game-diagnostics.cjs`: repeatable event/cap/cost investigation; run `node tests/game-diagnostics.cjs` or `npm run diagnostics`. This uses isolated fake storage, never player saves.
- `GAME_SPEC.md`, `ART_GUIDE.md`, `VOICE_GUIDE.md`, `BACKLOG.md`: original project documentation.
- `scripts/serve.mjs`, `package.json`, `.gitignore`, `.gitattributes`: local development setup.
- `outputs/MIGRATION.md` and `outputs/source-manifest.json`: historical migration artifacts (not present in this Acer clone).

Run `npm run check` for JavaScript syntax and the existing regression suite, or
run `node --check dist/game.js`, `node --check scripts/serve.mjs`, and
`node tests/game-smoke.cjs` directly.

## Saves

Save format remains `version: 3`, with compatible defaults for action usage, relationship timing and persisted activity receipts. Existing base pay, career progression and pending activity outcomes are retained. There are three browser-local slots using
`adulting-life-v03-slot-1` through `adulting-life-v03-slot-3`.
Saves on the published Site do not automatically appear locally: browser storage
is isolated by origin. Keep using the same local address and port for the same
save slots. `localhost` and `127.0.0.1` are separate origins, as are different
ports and browser profiles. No live save data was copied or modified.

## Git and publishing

The initial migration used the GitHub Desktop repository at
`C:\Users\Kesho\OneDrive\Documents\GitHub\Adulting Life Sim RPG`.
The target repository's existing `.git` directory, history, configuration, and
remotes were preserved. Those statements describe the initial migration, not the current Git status.
The current Acer working copy is `C:\GitHub\Adulting-Life-Sim-RPG`.

The original source commit listed above records the game's provenance; its
`.git` directory was not copied into this repository. `outputs/MIGRATION.md`
is the historical report from the initial Codex workspace migration;
`outputs/REPOSITORY_COPY.md` records the copy into this repository.

`.openai/hosting.json` is retained unchanged as original provenance and identifies
the existing live Site. There is deliberately no deployment script. Local start
and check commands do not publish or update the Site. Treat that Site as read-only
unless a future request explicitly authorizes deployment.
