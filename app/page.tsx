import Link from "next/link";
import { AuthLink } from "../components/auth-dialog";
import { playerCookie } from "../lib/auth";
import { championship, qualifiers } from "../lib/season";
import { currentEvent, playerRecord } from "../lib/store";

export const dynamic = "force-dynamic";

export default async function Home() {
  const id = await playerCookie();
  const signedIn = id && await playerRecord(id);
  const currentId = (await currentEvent()).event.id;
  return (
  <main className="wrap home-page">
    <section className="hero">
      <picture className="hero-art">
        <source media="(max-width: 660px)" srcSet="/lsw/leaderboard-mobile.webp" />
        <img src="/lsw/leaderboard.webp" alt="" width={1425} height={860} fetchPriority="high" />
      </picture>
      <div className="hero-copy">
        <h1 className="hero-title">
          <img className="hero-cup" src="/lsw/baby-bottle-blue.svg" alt="" width={48} height={48} />
          <img className="hero-wordmark" src="/lsw/baby-cup-wordmark.webp" alt="Baby Cup" width={244} height={60} />
        </h1>
        <p className="intro">Four qualifiers. A best-of-three May championship. One run per qualifier match, best of three in the finals.</p>
        <Link className="action-link" href="/schedule">See the schedule</Link>
      </div>
    </section>
    <section className="section" id="schedule">
      <h2>Season schedule</h2>
      <p className="section-copy">
        {signedIn ? <Link href="/me">Check registration</Link> : <><AuthLink>Log in</AuthLink> to enter an open qualifier.</>}
      </p>
      <div className="events">
        {[...qualifiers, championship].map(({ id, name, window }, index) => (
          <article className={index === qualifiers.length ? "event final" : "event"} key={id}>
            {index === qualifiers.length ? <img className="event-trophy" src="/lsw/sippy-cup.svg" alt="" width={58} height={58} /> : null}
            <p className="event-window">{window}</p>
            <h3>{name}</h3>
            {id === currentId ? <Link href="/bracket">Bracket</Link> : null}
          </article>
        ))}
      </div>
    </section>
  </main>
  );
}
