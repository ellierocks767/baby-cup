import { placeLabel } from "../lib/placements";
import { formatRaceTime } from "../lib/race-time";
import type { allTime } from "../lib/src";

type CareerRow = Awaited<ReturnType<typeof allTime>>[number];
const detailPoints = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });

export function CareerBreakdown({ row }: { row: CareerRow }) {
  return (
    <>
    <div className="career-breakdown-grid">
      <section>
        <h3>Performance · {row.performance}</h3>
        {row.runs.length ? row.runs.map((run) => (
          <p key={run.category}>
            <strong>{run.board}</strong><br />
            <a href={run.runLink}>{formatRaceTime(Math.round(run.time * 1000))}</a>
            {" · "}Record {formatRaceTime(Math.round(run.record * 1000))} · {run.field} runners<br />
            {detailPoints.format(run.points)} points at {run.weight * 100}% weight
          </p>
        )) : <p>No qualifying solo times.</p>}
        {row.rawPerformance > row.performance ? (
          <p>{row.rawPerformance} before the soft cap · {row.performance} counted</p>
        ) : null}
      </section>
      <section>
        <h3>Participation · {row.participation}</h3>
        {row.categories.length ? row.categories.map((result) => (
          <p key={result.category}>{result.board} · {result.points} points</p>
        )) : <p>No qualifying categories.</p>}
      </section>
      <section>
        <h3>Activity · {row.activity}</h3>
        {row.years.length ? row.years.map((year) => (
          <p key={year.year}>{year.year} · {year.days} run {year.days === 1 ? "day" : "days"} across {year.quarters} {year.quarters === 1 ? "quarter" : "quarters"} · {detailPoints.format(year.points)} points</p>
        )) : <p>No dated verified runs.</p>}
      </section>
      {row.cupResults.length ? <section>
        <h3>Baby Cup · {row.cup}</h3>
        {row.cupResults.map((result) => (
          <p key={result.event}>{result.url ? <a href={result.url}>{result.name}</a> : result.name} · {placeLabel(result.placement)} · {result.points} points</p>
        ))}
      </section> : null}
    </div>
    <p className="table-note">Performance and activity totals are rounded after adding their entries.</p>
    </>
  );
}
