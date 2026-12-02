import type { Metadata } from "next";
import { adminConfigured, isAdmin } from "../../lib/auth";
import { seasonEvents } from "../../lib/season";
import { eventPreview, eventState, readSeason } from "../../lib/store";
import { addPlayer, changeSeedLock, clear, decide, dq, dropPlayer, forfeit, generate, login, registration, reorder, undo } from "./actions";

export const metadata: Metadata = { title: "Organizer | Baby Cup" };
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  if (!adminConfigured()) {
    return <main className="wrap section organizer-page"><h1>Organizer</h1><p className="section-copy">Set ADMIN_PASSWORD in the server environment, then restart the site.</p></main>;
  }
  if (!(await isAdmin())) {
    return (
      <main className="wrap section organizer-page">
        <h1>Organizer</h1>
        {error ? <p className="panel live">{error}</p> : null}
        <form className="panel organizer-login" action={login}>
          <label htmlFor="organizer-password">Organizer password</label>
          <input id="organizer-password" name="password" type="password" autoComplete="current-password" required />
          <button>Log in</button>
        </form>
      </main>
    );
  }

  const data = await readSeason();
  const events = await Promise.all(seasonEvents.map(async (event) => {
    const state = eventState(event.id, data);
    const seeds = state.matches.length ? state.seeds : (await eventPreview(event.id, data)).seeds;
    return { event, state, seeds };
  }));

  return (
    <main className="wrap section organizer-page">
      <h1>Organizer</h1>
      <p className="section-copy">Manage registration, seeds, and disputed results.</p>
      {error ? <p className="panel live">{error}</p> : null}
      {events.map(({ event, state, seeds }) => {
        const live = state.matches.length > 0;
        const inactiveLocks = Object.entries(state.seedLocks).filter(([id]) => !seeds.some((seed) => seed.id === id));
        return (
          <section className="panel admin-event" key={event.id}>
            <h2>{event.name}</h2>
            <p className="section-copy">{event.window}{state.complete ? " · Finished" : state.matches.length ? " · In progress" : state.registrationOpen ? " · Registration open" : state.next ? " · Registration closed" : ""}</p>
            {state.next && !state.matches.length ? (
              <form action={registration}>
                <input type="hidden" name="eventId" value={event.id} />
                <input type="hidden" name="open" value={state.registrationOpen ? "no" : "yes"} />
                <button>{state.registrationOpen ? "Close registration" : "Open registration"}</button>
              </form>
            ) : null}
            {state.entrants.length ? <ul className="entrant-list">{state.entrants.map((entrant) => (
              <li key={entrant.playerId}>
                <span>{entrant.name}{entrant.disqualified ? " · disqualified" : ""}</span>
                {state.matches.length ? null : <form action={dropPlayer}><input type="hidden" name="eventId" value={event.id} /><input type="hidden" name="playerId" value={entrant.playerId} /><button className="ghost">Remove</button></form>}
                {state.matches.length && !entrant.disqualified ? <form action={dq}><input type="hidden" name="eventId" value={event.id} /><input type="hidden" name="playerId" value={entrant.playerId} /><button className="ghost">Disqualify</button></form> : null}
              </li>
            ))}</ul> : <p className="section-copy">No players yet.</p>}
            {state.matches.length ? <form action={clear}><input type="hidden" name="eventId" value={event.id} /><button className="ghost">Delete bracket</button></form> : (
              <div className="admin-row">
                <form className="admin-row" action={addPlayer}>
                  <input type="hidden" name="eventId" value={event.id} />
                  <input name="name" placeholder="Player name" aria-label={`Add a player to ${event.name}`} required />
                  <button>Add</button>
                </form>
                {state.entrants.length >= 2 ? <form action={generate}><input type="hidden" name="eventId" value={event.id} /><button>Launch bracket</button></form> : null}
              </div>
            )}
            {seeds.length ? <>
              <h3 className="seed-heading">{live ? "Seeds" : "Projected seeds"}</h3>
              <ol className="seed-list">{seeds.map((seed, index) => {
                const locked = state.seedLocks[seed.id];
                return (
                  <li key={seed.id}>
                    <span>{index + 1}. {seed.name}{locked ? ` · locked to #${locked}` : ""}</span>
                    {!live ? (
                      <form className="seed-controls" action={changeSeedLock}>
                        <input type="hidden" name="eventId" value={event.id} />
                        <input type="hidden" name="playerId" value={seed.id} />
                        <input type="number" name="seed" min={1} max={seeds.length} defaultValue={locked ?? index + 1} required aria-label={`Seed for ${seed.name}`} />
                        <button className="ghost" name="operation" value="lock">Lock seed</button>
                        {locked ? <button className="ghost" name="operation" value="unlock" formNoValidate>Unlock</button> : null}
                      </form>
                    ) : !state.seedLocked && !locked ? <span className="admin-row">
                      {index > 0 && !state.seedLocks[seeds[index - 1].id] ? <form action={reorder}><input type="hidden" name="eventId" value={event.id} /><input type="hidden" name="playerId" value={seed.id} /><input type="hidden" name="direction" value="up" /><button className="ghost">Up</button></form> : null}
                      {index < seeds.length - 1 && !state.seedLocks[seeds[index + 1].id] ? <form action={reorder}><input type="hidden" name="eventId" value={event.id} /><input type="hidden" name="playerId" value={seed.id} /><input type="hidden" name="direction" value="down" /><button className="ghost">Down</button></form> : null}
                    </span> : null}
                  </li>
                );
              })}</ol>
              <p className="table-note">{live
                ? "Seeds freeze when runners ready up or a result is recorded."
                : "Unlocked seeds update as the field changes. Locked seeds are reserved while a runner is out of the field or the slot is unavailable."}</p>
            </> : null}
            {!live && inactiveLocks.length ? <div className="admin-row">{inactiveLocks.map(([id, position]) => (
              <form className="seed-controls" action={changeSeedLock} key={id}>
                <input type="hidden" name="eventId" value={event.id} />
                <input type="hidden" name="playerId" value={id} />
                <button className="ghost" name="operation" value="unlock">Release reserved seed #{position}</button>
              </form>
            ))}</div> : null}
            {state.ready.map((match) => (
              <div className="admin-match" key={match.id}>
                <p className="section-copy">{match.players.map((player) => player.name).join(" vs ")}{match.votes.length ? ` · ${match.votes.map((vote) => `${vote.voter} marked ${vote.winner}`).join("; ")}` : " · no marks yet"}</p>
                <form className="admin-row" action={decide}>
                  <input type="hidden" name="eventId" value={event.id} />
                  <input type="hidden" name="matchId" value={match.id} />
                  <button name="winnerId" value={match.players[0].id}>{match.players[0].name} won</button>
                  <button name="winnerId" value={match.players[1].id}>{match.players[1].name} won</button>
                </form>
                <form className="admin-row" action={forfeit}>
                  <input type="hidden" name="eventId" value={event.id} />
                  <input type="hidden" name="matchId" value={match.id} />
                  <button className="ghost" name="winnerId" value={match.players[1].id}>{match.players[0].name} forfeits</button>
                  <button className="ghost" name="winnerId" value={match.players[0].id}>{match.players[1].name} forfeits</button>
                </form>
              </div>
            ))}
            {state.sides.map((side) => (
              <div className="bracket-side" key={side.title}>
                <h3>{side.title}</h3>
                {side.rounds.map((round) => (
                  <div key={round.title}>
                    <h4>{round.title}{round.bestOf > 1 ? ` · Best of ${round.bestOf}` : ""}</h4>
                    {round.matches.filter((match) => state.reported.includes(match.id)).map((match) => (
                      <form className="admin-row" action={undo} key={match.id}>
                        <input type="hidden" name="eventId" value={event.id} />
                        <input type="hidden" name="matchId" value={match.id} />
                        <span>{match.players.map((player) => `${player.name} ${player.score ?? ""}`.trim()).join(" · ")}</span>
                        <button className="ghost">Undo</button>
                      </form>
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </section>
        );
      })}
    </main>
  );
}
