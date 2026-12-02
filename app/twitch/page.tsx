import type { Metadata } from "next";
import { loadStreams } from "../../lib/feeds";

export const metadata: Metadata = {
  title: "Live on Twitch | Baby Cup",
  description: "Live LEGO Star Wars: The Video Game speedruns on Twitch.",
};

export const revalidate = 30;

export default async function TwitchPage() {
  const feed = await loadStreams();

  return (
    <main className="wrap section streams-page">
      <h1>Live on Twitch</h1>
      <p className="section-copy">
        LEGO Star Wars: The Video Game speedruns tracked by <a href="https://therun.gg">TheRun.gg</a>.
      </p>
      {feed.state === "unavailable" ? (
        <p className="panel live stream-state">TheRun.gg’s live feed is temporarily unavailable.</p>
      ) : feed.streams.length ? (
        <ul className="stream-list">
          {feed.streams.map(({ login, user, category }) => (
            <li className="panel" key={login}>
              <a className="stream-link" href={`https://www.twitch.tv/${login}`}>
                <strong>{user}</strong><span aria-hidden="true">↗</span>
                <small>{category}</small>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="panel live stream-state stream-empty"><img src="/lsw/sippy-cup-blue.svg" alt="" width={36} height={36} />No tracked runs are live right now.</p>
      )}
    </main>
  );
}
