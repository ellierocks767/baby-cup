import { loadStandings, loadStreams } from "../lib/feeds";
import { championship, countedResults, finalSlots, qualifiers, scoring, standings } from "../lib/season";

export const revalidate = 120;

const example = standings([
  [{ id: "a", name: "Runner A", placement: 1 }, { id: "b", name: "Runner B", placement: 2 }, { id: "c", name: "Runner C", placement: 3 }],
  [{ id: "a", name: "Runner A", placement: 4 }, { id: "b", name: "Runner B", placement: 1 }, { id: "c", name: "Runner C", placement: 2 }],
  [{ id: "a", name: "Runner A", placement: 2 }, { id: "b", name: "Runner B", placement: 3 }, { id: "c", name: "Runner C", placement: 1 }],
  [{ id: "a", name: "Runner A", placement: 1 }, { id: "b", name: "Runner B", placement: 2 }, { id: "c", name: "Runner C", placement: 4 }],
]);

function Mark() {
  return <span className="mark" aria-hidden="true"><i /><i /><i /><i /></span>;
}

export default async function Home() {
  const [season, twitch] = await Promise.all([loadStandings(), loadStreams()]);
  const rows = season.state === "ready" ? season.rows : season.state === "pending" ? example : [];
  const tiedAtCutoff = rows.length > finalSlots && rows[finalSlots - 1].rank === rows[finalSlots].rank
    ? rows[finalSlots].rank : finalSlots + 1;

  return (
    <>
      <header className="header" id="top">
        <div className="wrap header-inner">
          <a className="brand" href="#top"><Mark /> BABY CUP</a>
          <nav aria-label="Main navigation">
            <a href="#schedule">Schedule</a>
            <a href="#standings">Standings</a>
            <a href="#live"><span className="dot" /> Twitch</a>
          </nav>
        </div>
      </header>
      <main className="wrap">
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow"><span className="dot" /> SEASON FORMAT DRAFT</p>
            <h1>BABY<span>CUP</span></h1>
            <p className="game">LEGO Star Wars: The Video Game</p>
            <p className="intro">Four speedrun tournaments from fall to spring. Eight runners race for the championship.</p>
            <a className="button" href="#schedule">Season schedule <span aria-hidden="true">↘</span></a>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="orbit orbit-one" /><div className="orbit orbit-two" />
            <span className="spark spark-one">✦</span><span className="spark spark-two">✦</span>
            <div className="trophy">
              <div className="handle left" /><div className="handle right" />
              <div className="cup"><Mark /></div><div className="stem" /><div className="base" />
            </div>
          </div>
        </section>
        <section className="section" id="schedule">
          <h2>Season schedule</h2>
          <p className="section-copy">Proposed windows. Registration and brackets will be on start.gg.</p>
          <div className="events">
            {[...qualifiers, championship].map(({ name, window, slug }, index) => (
              <article className={index === qualifiers.length ? "event final" : "event"} key={name}>
                <p className="eyebrow">{window}</p>
                <h3>{name}</h3>
                {slug ? <a href={`https://www.start.gg/${slug}`}>View on start.gg ↗</a> : <p>Dates TBD</p>}
              </article>
            ))}
          </div>
        </section>
        <section className="section" id="standings">
          <h2>Championship qualification</h2>
          <p className="section-copy">Your best {countedResults} finishes count. The top {finalSlots} runners earn championship invites.</p>
          <div className="standings">
            <div className="panel">
              <h3>{season.state === "pending" ? "Example standings" : "Season standings"}</h3>
              {rows.length ? <table>
                <thead><tr><th scope="col">Rank</th><th scope="col">Runner</th><th scope="col">Points</th></tr></thead>
                <tbody>{rows.map(({ rank, name, points }, index) => (
                  <tr key={index} className={season.state === "ready" && rank >= tiedAtCutoff && rank <= finalSlots ? "cutoff" : undefined}>
                    <td>{rank}</td><td>{name}</td><td>{points}</td>
                  </tr>
                ))}</tbody>
              </table> : <p>{season.state === "unavailable" ? "start.gg standings are temporarily unavailable." : "Points appear after a qualifier finishes."}</p>}
              {season.state === "ready" && tiedAtCutoff <= finalSlots && <p className="table-note">A runoff is needed to settle the championship cutoff if this tie holds.</p>}
            </div>
            <div className="panel">
              <h3>Points per qualifier</h3>
              <dl className="points">{scoring.map(({ label, points }) => (
                <div key={label}><dt>{label}</dt><dd>{points}</dd></div>
              ))}</dl>
              <p className="table-note">Ties go to the better counted finishes, compared one at a time. A tie at the cutoff after the last qualifier goes to a runoff.</p>
            </div>
          </div>
        </section>
        <section className="section" id="live">
          <h2>Live on Twitch</h2>
          <p className="section-copy">Speedruns in the LEGO Star Wars: The Video Game category.</p>
          <div className="panel live">
            {twitch.state === "ready" && twitch.streams.length > 0 ? (
              <ul>{twitch.streams.map((stream) => (
                <li key={stream.id}>
                  <a href={`https://www.twitch.tv/${stream.user_login}`}>{stream.user_name} ↗</a>
                  <p>{stream.title}</p><span>{stream.viewer_count} watching</span>
                </li>
              ))}</ul>
            ) : <p>{twitch.state === "pending" ? "The Twitch feed hasn’t been connected yet."
              : twitch.state === "unavailable" ? "The Twitch feed is temporarily unavailable." : "No matching speedruns are live right now."}</p>}
          </div>
        </section>
      </main>
      <footer className="wrap footer"><a className="brand" href="#top"><Mark /> BABY CUP</a><p>Community speedrun tournament series</p></footer>
    </>
  );
}
