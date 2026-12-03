"use client";

import { useEffect, useState } from "react";
import { raceCountdownMs } from "../lib/race-time";

type Result = { kind: "time"; ms: number; confirmed?: boolean } | { kind: "forfeit" };
type Snapshot = {
  players: { id: string; name: string; ready: boolean; result: Result | null }[];
  you: string | null;
  goAt: number | null;
  serverNow: number;
  tied: boolean;
  winnerId: string | null;
  scores: Record<string, string>;
  bestOf: number;
  games: { winnerId: string; scores: Record<string, string> }[];
  wins: Record<string, number>;
};

function format(ms: number) {
  const safe = Math.max(0, ms);
  const minutes = Math.floor(safe / 60000);
  const seconds = Math.floor(safe / 1000) % 60;
  const millis = safe % 1000;
  return `${minutes}:${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}

export function RaceRoom({ eventId, matchId }: { eventId: string; matchId: string }) {
  const [state, setState] = useState<Snapshot | null>(null);
  const [error, setError] = useState("");
  const [clock, setClock] = useState<{ now: number; skew: number } | null>(null);

  useEffect(() => {
    let stop = false;
    async function load() {
      const response = await fetch(`/api/race?event=${eventId}&match=${matchId}`, { cache: "no-store" });
      const body = await response.json();
      if (stop) return;
      if (!response.ok) setError(body.error ?? "Could not open this race");
      else {
        const now = Date.now();
        setState(body);
        setClock({ now, skew: body.serverNow - now });
      }
    }
    load();
    const poll = setInterval(load, 400);
    const tick = setInterval(() => setClock((current) => current ? { ...current, now: Date.now() } : current), 50);
    return () => { stop = true; clearInterval(poll); clearInterval(tick); };
  }, [eventId, matchId]);

  async function act(action: string, finish?: { goAt: number | null; time: FormDataEntryValue | null }) {
    const response = await fetch("/api/race", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: eventId, match: matchId, action, ...finish }),
    });
    const body = await response.json();
    if (!response.ok) setError(body.error ?? "Could not update the race");
    else { setError(""); setState(body); }
  }

  if (!state || !clock) return <p className="section-copy">{error || "Opening the race room…"}</p>;
  const corrected = clock.now + clock.skew;
  const you = state.players.find((player) => player.id === state.you);
  const untilStart = state.goAt == null ? null : state.goAt - corrected;
  const racing = untilStart != null && untilStart <= 0 && !state.winnerId;
  const countdown = untilStart != null && untilStart > 0 ? Math.ceil(untilStart / 1000) : null;
  const canConfirm = !state.winnerId && you?.result?.kind === "time" && you.result.confirmed === false;
  const display = you?.result?.kind === "time" ? format(you.result.ms)
    : racing ? format(corrected - (state.goAt ?? corrected))
    : countdown != null ? String(countdown)
    : "0:00.000";
  const timeClass = countdown != null ? "gold" : you?.result ? "done" : "";

  return (
    <div className="race-room">
      <div className="livesplit" aria-live="polite">
        <header>Baby Cup</header>
        <p className={`time ${timeClass}`}>{display}</p>
        <footer>{countdown != null ? "Get ready" : state.winnerId ? "Race over" : canConfirm ? "Confirm your time" : you?.result ? "Waiting for opponent" : racing ? "Running" : "Not started"}</footer>
      </div>
      {state.bestOf > 1 ? (
        <div className="panel series">
          <p>Best of {state.bestOf} · {state.winnerId ? "Series over" : `Run ${state.games.length + 1}`} · {state.players.map((player) => `${player.name} ${state.wins[player.id] ?? 0}`).join(" – ")}</p>
          {state.games.length ? <ol>{state.games.map((game, index) => (
            <li key={index}>{state.players.map((player) => `${player.name} ${game.scores[player.id] || "–"}`).join(" · ")} · {state.players.find((player) => player.id === game.winnerId)?.name} won</li>
          ))}</ol> : null}
        </div>
      ) : null}
      {state.tied ? <p className="panel live">Those times matched. Ready up and race again.</p> : null}
      {error ? <p className="panel live" role="alert">{error}</p> : null}
      <ul className="entrant-list stack">
        {state.players.map((player) => (
          <li key={player.id}>
            <span>{player.name}{player.id === state.you ? " · you" : ""}</span>
            <span>{player.result?.kind === "time" ? format(player.result.ms) + (player.result.confirmed === false ? " · pending" : "") : player.result?.kind === "forfeit" ? "Forfeit" : player.ready ? "Ready" : "Not ready"}</span>
          </li>
        ))}
      </ul>
      {canConfirm && you.result?.kind === "time" ? (
        <form className="panel finish-review" key={state.goAt} onSubmit={(event) => {
          event.preventDefault();
          void act("confirm", { goAt: state.goAt, time: new FormData(event.currentTarget).get("time") });
        }}>
          <label htmlFor="finish-time">Final time</label>
          <input id="finish-time" name="time" type="text" defaultValue={format(you.result.ms)} required aria-describedby="finish-format" />
          <small id="finish-format">Format m:ss.mmm. Adjust the time if needed, then confirm.</small>
          <button>Confirm time</button>
        </form>
      ) : null}
      {you && !you.result && !state.winnerId ? (
        <div className="admin-row">
          {untilStart == null ? <button onClick={() => act(you.ready ? "unready" : "ready")}>{you.ready ? "Cancel ready" : "Ready"}</button> : null}
          {racing && !you.result ? <button onClick={() => act("finish")}>Finish</button> : null}
          {!you.result ? <button className="ghost" onClick={() => act("forfeit")}>Forfeit</button> : null}
        </div>
      ) : null}
      {you && !you.result && !state.winnerId && untilStart == null ? (
        <p className="section-copy">Once both players are ready, a {raceCountdownMs / 1000}-second countdown begins and both clocks start together. Ready can’t be cancelled once it starts.</p>
      ) : null}
      {state.winnerId ? <p className="section-copy">{state.players.find((player) => player.id === state.winnerId)?.name} won{state.bestOf > 1 ? ` the series ${Math.max(...Object.values(state.wins))}–${Math.min(...Object.values(state.wins))}` : ""}.</p> : null}
    </div>
  );
}
