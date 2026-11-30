# Baby Cup pilot season

Run the format from January to May before deciding whether to use it year-round. Use the pilot to see whether runners return for multiple qualifiers, whether the points and cutoff make sense, and how much work it takes to run each event. Brackets and results live on this site. The organizer page is `/admin`.

| Event | Target window | Entry |
| --- | --- | --- |
| Qualifier 1 | January | Open entry on the site |
| Qualifier 2 | February | Open entry on the site |
| Qualifier 3 | March | Open entry on the site |
| Qualifier 4 | April | Open entry on the site |
| Baby Cup Championship | May | Eight invites |

Each event, including the championship, is a double-elimination bracket. Each match is best of one. The site records the times, advances the winner, and drops the loser. If the undefeated player loses the grand final, it adds the reset match. Players who go out in the same round share that place. Category, timing, setups, forfeits, disqualifications, declined invites, and the cutoff matches are on the [rules page](app/rules/page.tsx).

## Qualification proposal

| Placement | Points |
| --- | ---: |
| 1st | 100 |
| 2nd | 75 |
| 3rd | 60 |
| 4th | 50 |
| 5th–8th | 35 |
| 9th–16th | 20 |
| 17th and below | 0 |

Each runner's best three tournament placements count. For example, 1st, 1st, 2nd, and 4th earn 275 points. The May championship does not add more points. Break ties by comparing each runner's best placement, then second best, then third. If that tie covers the last qualifying spots, those players play for the spots still open: one match if it is two players and one spot, otherwise single elimination until the open spots are filled.

Runners create an account, with Discord or a password, and register for qualifiers themselves. A match is played in a race room: both players ready up, the clock starts together, and the faster finish wins. The same account is one player all season, so a rename does not split their points. Confirm the final standings before sending invites.

## Site setup

Run `npm ci` and `npm run dev`. For a production check, run `npm run build` and `npm start`.

Set the server-side environment variables from [.env.example](.env.example). Locally they live in `.env.local`, and the season is stored in `data/season.json`. On Vercel, set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` from an Upstash Redis database. Vercel does not keep that file, so registrations, brackets, and race results are saved in Redis instead. The Redis database starts empty. `data/` is not deployed.

- Set `ADMIN_PASSWORD` for the organizer page. Only finished qualifiers score. The championship is a bracket and does not add points. A disqualified player is left out of the points and out of tiebreaks.
- Set `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, and `DISCORD_ORIGIN` to the public site origin, such as `https://baby-cup.vercel.app`. Add `https://that-origin/auth/discord/callback` as a Discord redirect. Login and organizer cookies are marked secure on Vercel.
- The Twitch page uses [TheRun.gg's live feed](https://therun.gg/api/live). It shows channels with an active LEGO Star Wars: The Video Game run and a live Twitch stream. Runners need to send their splits to TheRun.gg to appear.

The header artwork and podium stud sprites come from the [LSW1 leaderboard theme](https://www.speedrun.com/lsw). The Baby Cup wordmark fill (`#007cff`) matches the GameCube pause menu text blue, sampled from a [Dolphin 1080p capture](https://www.youtube.com/watch?v=8lFWMPx_VaA). The traced SVG lives at [public/lsw/baby-cup-wordmark.svg](public/lsw/baby-cup-wordmark.svg); export PNG from it when the wordmark changes.
