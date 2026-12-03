import assert from "node:assert/strict";
import { test } from "node:test";
import { champion, createBracket, isComplete, playersIn, report } from "../lib/elim";
import { formatRaceTime } from "../lib/race-time";
import { parseTime } from "../lib/elim";

test("a two-player bracket finishes when the undefeated player wins the grand final", () => {
  let matches = createBracket(["ada", "bea"]);
  const winners = matches.find((match) => match.side === "winners" && !match.winnerId);
  assert.ok(winners);
  assert.deepEqual(playersIn(matches, winners.id), ["ada", "bea"]);
  matches = report(matches, winners.id, "ada", { ada: "54:34.000", bea: "56:45.000" });
  const grand = matches.find((match) => match.id === "grand");
  assert.deepEqual(playersIn(matches, "grand"), ["ada", "bea"]);
  assert.equal(grand && playersIn(matches, grand.id)?.[0], "ada");
  matches = report(matches, "grand", "ada", {});
  assert.equal(matches.some((match) => match.id === "reset"), false);
  assert.equal(champion(matches), "ada");
  assert.equal(isComplete(matches), true);
});

test("the losers-bracket winner forces a grand-final reset", () => {
  let matches = createBracket(["ada", "bea"]);
  const winners = matches.find((match) => match.side === "winners" && !match.winnerId)!;
  matches = report(matches, winners.id, "ada", {});
  matches = report(matches, "grand", "bea", {});
  assert.equal(matches.some((match) => match.id === "reset"), true);
  assert.equal(isComplete(matches), false);
  matches = report(matches, "reset", "ada", {});
  assert.equal(champion(matches), "ada");
  assert.equal(isComplete(matches), true);
});

test("one bye advances and the bracket still needs two players", () => {
  const matches = createBracket(["ada", "bea", "cam"]);
  assert.equal(matches.some((match) => match.winnerId), true);
  assert.throws(() => createBracket(["ada"]), /two players/);
});

test("race times parse and format as minutes, seconds, and milliseconds", () => {
  assert.equal(formatRaceTime(90_546), "1:30.546");
  assert.equal(parseTime("1:30.546"), 90_546);
  assert.equal(parseTime("1:02:03.4"), 3_723_400);
  assert.equal(parseTime("nope"), null);
});

test("the bracket view keeps byes as empty slots and links each match to its feeders", async () => {
  const { bracketView } = await import("../lib/elim");
  const ids = ["a", "b", "c", "d", "e"];
  const sides = bracketView(createBracket(ids), new Map(), "qualifier", ids);
  assert.deepEqual(sides.map((side) => side.title), ["Winners", "Losers"]);
  const [first, second] = sides[0].rounds;
  assert.equal(first.link, "none");
  assert.equal(first.matches.length, 4);
  assert.equal(first.matches.filter((match) => match.hidden).length, 3);
  assert.equal(second.link, "pair");
  assert.deepEqual(second.matches[0].feeders, [false, true]);
  assert.equal(second.matches[0].players[0].seed, 1);
  assert.deepEqual(sides[0].rounds.slice(-1).map((round) => [round.title, round.link]), [["Grand Final", "straight"]]);
});
