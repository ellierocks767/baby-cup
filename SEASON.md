# Baby Cup season proposal

| Event | Target window | Entry |
| --- | --- | --- |
| Fall Qualifier 1 | October | Open registration on start.gg |
| Fall Qualifier 2 | November | Open registration on start.gg |
| Spring Qualifier 1 | February | Open registration on start.gg |
| Spring Qualifier 2 | March | Open registration on start.gg |
| Baby Cup Championship | Late April or May | Eight invites on start.gg |

Use the same solo speedrun category and match rules for all four qualifiers. Publish the category, timing rules, platform policy, and bracket format together before registration opens. Leave April clear for a runoff and invite confirmations.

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

Sum each runner's best three of four results. For example, 1st, 1st, 2nd, and 4th gives 275 points. This gives every runner one drop for a missed event or an off day. Tie on points? Compare each runner's best counted placement, then second best, then third. After the last qualifier, use a runoff for any remaining tie that crosses the invite cutoff.

Require the same start.gg account across the season. Review and finalize official placements before using them to send invites. Decide how to handle disqualifications, no-shows, declined invites, and runoff format before publishing the rules. The prototype uses recorded placements and flags a tie across eighth place. Organizers still run the runoff and send invitations.

## Site setup

Run `npm ci` and `npm run dev`. For a production check, run `npm run build` and `npm start`.

Vercel can import the repository using the Next.js preset. Set the server-side environment variables from [.env.example](.env.example) in Vercel, or in `.env.local` for development.

- **start.gg** — Set `STARTGG_TOKEN` and fill in each event's full `tournament/<tournament>/event/<event>` slug in [lib/season.ts](lib/season.ts). Only completed qualifiers count. The importer needs a linked start.gg user for every entrant so changes to display names cannot split a runner's points.
- **Twitch** — Set `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET` from a Twitch developer app. Set `TWITCH_GAME_ID` if the category needs a direct Helix ID. The feed lists live channels in the game's category when the stream title or tags contain “speedrun,” “speed run,” or “speed-run.” Ask runners to tag their streams `Speedrun`.
