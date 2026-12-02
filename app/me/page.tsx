import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { playerCookie } from "../../lib/auth";
import { canVerifySpeedrunProfile } from "../../lib/src-verification";
import { displayPlayerName, hasVerifiedSpeedrunProfile, playerRecord, entrantOverview, openMatches } from "../../lib/store";
import { logout } from "../login/actions";
import { connectSrc, disconnectSrc, enterEvent, leaveEvent } from "./actions";

export const metadata: Metadata = { title: "Your season | Baby Cup" };
export const dynamic = "force-dynamic";

export default async function MePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const id = await playerCookie();
  const player = id ? await playerRecord(id) : null;
  if (!id || !player) redirect("/login");
  const name = displayPlayerName(player);
  const { error } = await searchParams;
  const events = await entrantOverview(id);
  const matches = await openMatches(id);
  const verified = hasVerifiedSpeedrunProfile(player);
  const canVerify = !verified && await canVerifySpeedrunProfile();

  return (
    <main className="wrap section account-page">
      <div className="account-heading">
        <h1>{name}</h1>
        <form action={logout}><button className="ghost">Log out</button></form>
      </div>
      {error ? <p className="panel live" role="alert">{error}</p> : null}
      <div className="account-grid">
        <section className="panel admin-event">
          <h2 id="speedrun-profile">Speedrun.com</h2>
          {player.srcId ? (
            <form className="admin-row" action={disconnectSrc}>
              <a href={`https://www.speedrun.com/users/${encodeURIComponent(player.srcId)}`}>{player.srcName ?? player.srcId}</a>
              <span>{verified ? "Verified" : "Verification pending"}</span>
              <button className="ghost">Unlink</button>
            </form>
          ) : null}
          {canVerify ? (
            <>
              <p className="section-copy">Sign in to <a href="https://www.speedrun.com/" target="_blank" rel="noreferrer">Speedrun.com</a>, then open your account menu and choose Settings → API. Paste your API key below. Baby Cup discards it after verification.</p>
              <form className="admin-row" action={connectSrc}>
                <input type="password" name="apiKey" aria-label="Speedrun.com API key" placeholder="Speedrun.com API key" autoComplete="off" required maxLength={250} />
                <button>Verify profile</button>
              </form>
            </>
          ) : !verified ? <p className="section-copy">Open Baby Cup over HTTPS to verify your profile.</p> : null}
        </section>
        <section className="panel admin-event">
          <h2>Registration</h2>
          {!verified ? <p className="section-copy">A verified Speedrun.com profile is required to register so we can use your GameCube runs to seed you.</p> : null}
          <ul className="entrant-list stack">
            {events.map((event) => (
              <li key={event.id}>
                <span>{event.name} · {event.window} · {event.count} entered{event.entered ? " · you are in" : ""}</span>
                {event.open && !event.entered && verified ? <form action={enterEvent}><input type="hidden" name="eventId" value={event.id} /><button>Register</button></form> : null}
                {event.open && !event.entered && !verified ? <a href="#speedrun-profile">Verify your Speedrun.com profile to register</a> : null}
                {event.entered && !event.started ? <form action={leaveEvent}><input type="hidden" name="eventId" value={event.id} /><button className="ghost">Withdraw</button></form> : null}
                {event.upcoming && !event.open && !event.started ? <span>Registration is closed</span> : null}
              </li>
            ))}
          </ul>
        </section>
        <section className="panel admin-event">
          <h2>Your matches</h2>
          {matches.length ? <ul className="entrant-list stack">{matches.map((match) => (
            <li key={`${match.eventId}-${match.matchId}`}>
              <span>{match.eventName} · {match.round}{match.bestOf > 1 ? ` (best of ${match.bestOf})` : ""}: you vs {match.opponent}</span>
              <Link href={`/race/${match.eventId}/${match.matchId}`}>Enter race room</Link>
            </li>
          ))}</ul> : <p className="section-copy">No matches are waiting on you.</p>}
        </section>
      </div>
    </main>
  );
}
