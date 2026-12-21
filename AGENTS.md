# Project constraints

## Commands

Run from the repo root. Routes live in `app/`, shared logic in `lib/` and tests in `tests/`.

- Install locked dependencies with `npm ci --prefer-offline`.
- Type-check with `npm run typecheck` and lint with `npm run lint`.
- Run one test file with `npm exec -- tsx --test tests/season.test.ts`.
- Build with `npm run build`. Run the full CI sequence with `npm run check`.
- Check UI changes in a browser with `agent-browser` (the computer-use skill) against `npm run dev`; it runs on a hidden desktop. Look at the rendered page before calling a visual change done.

The season format lives in [SEASON.md](SEASON.md). How to run, test, and deploy lives in [README.md](README.md).

`data/season.json` and `.env*` stay off the remote. Production season state goes to Redis. Do not commit Speedrun.com cache files or credentials.

Category Extensions are not part of the all-time score. A GameCube board is the result that counts. Main changes go through a pull request after the initial repository bootstrap.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
