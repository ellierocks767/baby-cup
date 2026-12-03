import { CareerBreakdown } from "../../components/career-breakdown";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, ViewTransition } from "react";
import { countedResults, finalSlots, scoring } from "../../lib/season";
import { activityPoints, allTime, cupScoring, participationPoints, performanceSoftCap } from "../../lib/src";
import { placeLabel } from "../../lib/placements";
import { readSeason, seasonRows } from "../../lib/store";

export const metadata: Metadata = {
  title: "Standings | Baby Cup",
  description: "Baby Cup season standings. The best three qualifier finishes count, and the top eight are invited to the championship.",
};

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const podium = ["1st", "2nd", "3rd"];

function RankMark({ rank }: { rank: number }) {
  const place = podium[rank - 1];
  return <span className="board-rank">{place ? <img className="stud" src={`/lsw/${place}.png`} alt={place} width={22} height={22} /> : rank}</span>;
}

const pageSize = 25;
const careerScores = [
  ["performance", "Performance"],
  ["participation", "Participation"],
  ["activity", "Activity"],
  ["cup", "Baby Cup"],
] as const;

export default async function StandingsPage({ searchParams }: {
  searchParams: Promise<{ runner?: string | string[]; page?: string | string[] }>;
}) {
  const rows = seasonRows(await readSeason());
  const tiedAtCutoff = rows.length > finalSlots && rows[finalSlots - 1].rank === rows[finalSlots].rank
    ? rows[finalSlots].rank : finalSlots + 1;
  const cutoffIndex = rows.findIndex((row) => row.rank > finalSlots);

  return (
    <main className="wrap section standings-page">
      <h1>Standings</h1>
      <p className="section-copy">Your best {countedResults} qualifier finishes count. The top {finalSlots} are invited to the May championship.</p>
      <details className="panel scoring-details">
        <summary>Qualifier points by placement</summary>
        <ol className="score-key">
          {scoring.map(({ label, points }, index) => (
            <li key={label}>
              {podium[index] ? <img src={`/lsw/${podium[index]}.png`} alt="" width={16} height={16} /> : null}
              <span>{label}</span>
              <strong>{points}</strong>
            </li>
          ))}
          <li><span>17th+</span><strong>0</strong></li>
        </ol>
      </details>
      {rows.length ? (
        <ol className="board">
          {rows.flatMap((row, index) => {
            const bubble = row.rank >= tiedAtCutoff && row.rank <= finalSlots;
            const outside = row.rank > finalSlots;
            const player = (
              <li key={row.name} className={bubble ? "bubble" : outside ? "outside" : "in"}>
                <RankMark rank={row.rank} />
                <span className="board-name">{row.name}</span>
                <span className="board-best">{row.best.map(placeLabel).join(" · ")}</span>
                <span className="board-points">{row.points}</span>
              </li>
            );
            return index === cutoffIndex ? [<li key="cutoff" className="cutoff-row">Below the cutoff</li>, player] : [player];
          })}
        </ol>
      ) : <p className="panel live">No completed qualifiers.</p>}
      {tiedAtCutoff <= finalSlots ? <p className="table-note">If the cutoff tie holds after the last qualifier, the tied players race for the remaining championship spots.</p> : null}
      <section className="career" id="all-time">
        <h2>All-time</h2>
        <details className="panel scoring-details">
          <summary>How all-time points work</summary>
          <ul>
            <li>Solo times score against the record on the same GameCube or PC board. Any% starts at 1,000 points and other full-game categories start at 700. The base scales with field size up to ten runners, and the time multiplier is (record ÷ your time) to the sixth power.</li>
            <li>Each category counts once across platforms and variants. Your best category earns full points, your second earns 35%, and your third earns 20%.</li>
            <li>The first {performanceSoftCap.threshold} performance points count in full. Points above that count at {performanceSoftCap.excessPercent}%.</li>
            <li>Boards need at least four distinct runners or teams. Older personal bests still count. Category Extensions and individual levels are excluded.</li>
            <li>Earn {participationPoints.solo} extra points per solo category or {participationPoints.coop} for a co-op-only category.</li>
            <li>Verified full-game runs on any platform, including co-op, earn {activityPoints.year} points per active calendar year and {activityPoints.quarter} per active quarter. Distinct run days add a bonus that approaches {activityPoints.runDayBonus} points per quarter, with each extra day worth less. Each year’s activity is worth half as much after {activityPoints.halfLifeYears} calendar years.</li>
            <li>Each official Baby Cup placement earns {cupScoring.entry} points, plus {cupScoring.placementPercent}% of the qualifier points for that placement, rounded per event. Archived start.gg events count too.</li>
          </ul>
        </details>
        <Suspense fallback={<ViewTransition exit="reveal-out" default="none"><p className="panel live loading-note">Loading all-time standings…</p></ViewTransition>}>
          <ViewTransition enter="reveal-in" default="none"><CareerTable searchParams={searchParams} /></ViewTransition>
        </Suspense>
      </section>
    </main>
  );
}

async function CareerTable({ searchParams }: Parameters<typeof StandingsPage>[0]) {
  const [career, params] = await Promise.all([allTime(), searchParams]);
  const runner = typeof params.runner === "string" ? params.runner.trim() : "";
  const matches = career.map((row, index) => ({ ...row, rank: index + 1 }))
    .filter((row) => row.name.toLowerCase().includes(runner.toLowerCase()));
  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  const requested = typeof params.page === "string" && /^\d+$/.test(params.page) ? Number(params.page) : 1;
  const page = Math.min(pageCount, Math.max(1, requested));
  const start = (page - 1) * pageSize;

  function pageLink(next: number) {
    const query = new URLSearchParams({ page: String(next) });
    if (runner) query.set("runner", runner);
    return `/standings?${query}#all-time`;
  }
  return (
    <>
      {career.length ? <>
        <form className="career-search" action="/standings#all-time">
          <label htmlFor="runner">Find a runner</label>
          <input id="runner" name="runner" type="text" defaultValue={runner} />
          <button>Search</button>
          {runner ? <Link href="/standings#all-time">Clear search</Link> : null}
        </form>
        {matches.length ? <>
          <p className="table-note">{start + 1}–{Math.min(start + pageSize, matches.length)} of {matches.length} runners</p>
          <div className="career-columns" aria-hidden="true">
            <span>Rank</span><span>Runner</span>
            <div className="career-scores">{careerScores.map(([key, label]) => <span key={key}>{label}</span>)}</div>
            <span>Total</span>
          </div>
          <ol className="board career-board" start={start + 1}>
            {matches.slice(start, start + pageSize).map((row) => (
              <li key={row.id}>
                <RankMark rank={row.rank} />
                <span className="board-name">{row.weblink ? <a href={row.weblink}>{row.name}</a> : row.name}</span>
                <dl className="career-scores">
                  {careerScores.map(([key, label]) => (
                    <div key={key} className={key === "cup" && row.cup ? "career-cup-score" : undefined}>
                      <dt>{label}</dt><dd>{row[key]}</dd>
                    </div>
                  ))}
                </dl>
                <span className="board-points" aria-label={`${row.total} total points`}>{row.total}</span>
                <details className="career-breakdown">
                  <summary aria-label={`Points breakdown for ${row.name}`}>Points breakdown</summary>
                  <CareerBreakdown row={row} />
                </details>
              </li>
            ))}
          </ol>
          {pageCount > 1 ? <nav className="career-pagination" aria-label="All-time standings pages">
            {page > 1 ? <a href={pageLink(page - 1)}>Previous</a> : null}
            <span>Page {page} of {pageCount}</span>
            {page < pageCount ? <a href={pageLink(page + 1)}>Next</a> : null}
          </nav> : null}
        </> : <p className="panel live">No runners match “{runner}”.</p>}
      </> : <p className="panel live">Speedrun.com standings are not available right now.</p>}
    </>
  );
}
