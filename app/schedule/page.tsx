import type { Metadata } from "next";
import Link from "next/link";
import { championship, seasonEvents } from "../../lib/season";

export const metadata: Metadata = {
  title: "Schedule | Baby Cup",
  description: "Tentative seeding dates for the Baby Cup pilot season.",
};

const dateLabel = new Intl.DateTimeFormat("en-US", {
  weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
});

export default function SchedulePage() {
  return (
    <main className="wrap section schedule-page">
      <h1>Schedule</h1>
      <p className="section-copy">
        Seeding dates are tentative. Once the bracket is posted, arrange a race time with your opponent.
      </p>

      <section className="section" aria-labelledby="pilot-schedule">
        <h2 id="pilot-schedule">2027 pilot season</h2>
        <ol className="schedule-list">
          {seasonEvents.map((event) => {
            const final = event.id === championship.id;
            return (
              <li className={final ? "schedule-event schedule-final" : "schedule-event"} key={event.id}>
                <h3>{event.name}</h3>
                <time dateTime={event.seedDate}>{dateLabel.format(new Date(event.seedDate))}</time>
                {final ? <img src="/lsw/sippy-cup.svg" alt="" width={42} height={42} /> : null}
              </li>
            );
          })}
        </ol>
        <Link className="action-link" href="/bracket">View the bracket</Link>
      </section>
    </main>
  );
}
