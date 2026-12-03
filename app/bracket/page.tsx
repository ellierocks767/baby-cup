import type { Metadata } from "next";
import Link from "next/link";
import { playerCookie } from "../../lib/auth";
import { seasonEvents } from "../../lib/season";
import { currentEvent, eventPreview, eventState, projectedFieldSize, projectedSeeds, readSeason } from "../../lib/store";

export const metadata: Metadata = {
  title: "Bracket | Baby Cup",
  description: "The current Baby Cup bracket. Qualifier matches are one run with best-of-three finals, and every championship match is best of three.",
};

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function BracketSides({ sides }: { sides: ReturnType<typeof eventState>["sides"] }) {
  return sides.map((side) => (
    <section className="bracket-tree" key={side.title} aria-label={side.title}>
      {sides.length > 1 ? <h3>{side.title}</h3> : null}
      <div className="bracket-scroll">
        <div className="bracket-grid">
          {side.rounds.map((round) => (
            <div className={`bracket-col link-${round.link}`} key={round.title}>
              <h4 className="bracket-col-title">
                <span>{round.title}</span>
                {round.bestOf > 1 ? <span className="bracket-bo">Bo{round.bestOf}</span> : null}
              </h4>
              <div className="bracket-col-body">
                {round.matches.map((match) => {
                  const [top, bottom] = match.feeders ?? [false, false];
                  const feed = top && bottom ? "feed-both" : top ? "feed-top" : bottom ? "feed-bottom" : "";
                  const done = match.players.some((player) => player.winner);
                  return (
                    <div className={`bracket-slot ${feed}`} key={match.id}>
                      {match.hidden ? null : (
                        <div className={done ? "bracket-match complete" : "bracket-match"}>
                          {match.players.map((player, index) => (
                            <p className={`bracket-player${player.winner ? " winner" : ""}${player.name === "TBD" ? " pending" : ""}`} key={index}>
                              <span className="bracket-seed">{player.seed ?? ""}</span>
                              <span className="bracket-name">{player.name}</span>
                              <span className="bracket-score">{player.score ?? ""}</span>
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  ));
}

export default async function BracketPage() {
  const data = await readSeason();
  const { event, state } = await currentEvent(data);
  const playerId = await playerCookie();
  const mine = playerId ? state.ready.find((match) => match.players.some((player) => player.id === playerId)) : null;
  const status = state.complete ? "Finished" : "In progress";
  const next = seasonEvents.find((item) => eventState(item.id, data).next);
  const [preview, projection] = next ? await Promise.all([eventPreview(next.id, data), projectedSeeds(next.id, data)]) : [null, []];

  return (
    <main className="wrap section bracket-page">
      <h1>Bracket</h1>
      <p className="section-copy">Each match is one run, except the rounds marked best of three. Fastest time wins each run.</p>
      {state.matches.length ? <section className="bracket-event" id={event.id}>
        <h2>{event.name}</h2>
        <p className="section-copy">{event.window} · {status}</p>
        {mine ? <p className="section-copy"><Link className="action-link" href={`/race/${event.id}/${mine.id}`}>Enter your race room</Link></p> : null}
        <BracketSides sides={state.sides} />
      </section> : null}
      {next && preview ? <section className="bracket-event" id={next.id}>
        <h2>{next.name}</h2>
        <p className="section-copy">{next.window} · Bracket preview</p>
        {projection.length ? <details className="panel scoring-details">
          <summary>Projected seeds</summary>
          <p className="section-copy">Up to {projectedFieldSize} likely entrants: everyone registered, then runners on the main LSW1 leaderboard whose best verified Any% from the past 18 months is within 20% of the top pace, ranked by that run. Solo GameCube and PC runs compare directly once PC gets two minutes back for faster loads. Co-op Any% counts only for player 1, and only for runners without a solo Any%. Past Baby Cup entrants are judged on their lifetime best when they haven’t run lately. The bracket below uses confirmed registrations.</p>
          <ol className="projected-seeds">{projection.map((seed) => (
            <li key={seed.id}>{seed.name} <span className="section-copy">· {seed.registered ? "Registered" : "Not registered"}</span></li>
          ))}</ol>
        </details> : null}
        {preview.sides.length ? <BracketSides sides={preview.sides} />
          : <p className="panel live">The bracket preview appears once two runners enter.</p>}
      </section> : null}
    </main>
  );
}
