# Baby Cup

A tournament site for LEGO Star Wars: The Video Game. Four double-elimination qualifiers run from January through April. The top eight are invited to the May championship, a single-elimination bracket where every match is best of three.

The season format, points, and tiebreak are in [SEASON.md](SEASON.md). The public rules page is the category and race rules.

## Run locally

Use Node.js 22 or later.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Copy [.env.example](.env.example) to `.env.local` and set `ADMIN_PASSWORD` before using `/admin`. Discord login also needs `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET`, with `http://localhost:3000/auth/discord/callback` registered on the Discord application.

Run `npm run check` before pushing. It runs ESLint, TypeScript, the bracket and standings tests, and the production build.

## Data

Accounts, registration, brackets, and race results are the season. Locally they are stored in `data/season.json`, which is gitignored. With `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` set, the same data is stored in Redis instead. Vercel has no durable disk, so production requires Redis. A new Redis database starts empty. The local season file is not deployed.

All-time standings are read from the public Speedrun.com API and cached. The cache is `data/src-performance-v6-cache.json` locally and a Redis key in production. Category Extensions are not part of that score. Baby Cup points for a linked account are added from finished events.

The Twitch page reads [TheRun.gg's live feed](https://therun.gg/api/live). It shows channels with an active LEGO Star Wars: The Video Game run and a live stream. No token is required.

## Deploy on Vercel

1. Import this repository as a new Vercel project. Use the Next.js preset, the repository root, Node.js 22, `npm ci`, and `npm run build`.
2. Set `ADMIN_PASSWORD`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_ORIGIN`, `UPSTASH_REDIS_REST_URL`, and `UPSTASH_REDIS_REST_TOKEN`. `DISCORD_ORIGIN` is the public origin with no path, such as `https://baby-cup.vercel.app`.
3. Add `https://that-origin/auth/discord/callback` as a Discord redirect.
4. Deploy.

Login and organizer cookies are marked secure on Vercel. Preview deployments need their own Discord redirect, or they should use the production origin in `DISCORD_ORIGIN`. Vercel project creation, the Upstash database, and the Discord application are account setup, not part of the source tree.
