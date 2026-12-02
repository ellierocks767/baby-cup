import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { bestOf, bracketView, champion, createBracket, isComplete, placements, report } from "../lib/elim";

test("qualifiers play best of three in the winners, losers, and grand finals", () => {
  const matches = createBracket(["a", "b", "c", "d", "e", "f", "g", "h"]);
  const length = (id: string) => bestOf(matches, matches.find((match) => match.id === id)!, "qualifier");
  assert.equal(length("w-1-0"), 1);
  assert.equal(length("w-2-0"), 1);
  assert.equal(length("l-3-0"), 1);
  assert.equal(length("w-3-0"), 3);
  assert.equal(length("l-4-0"), 3);
  assert.equal(length("grand"), 3);
});

test("a grand-final reset is one run in every event", () => {
  let matches = createBracket(["ada", "bea"]);
  matches = report(matches, "w-1-0", "ada", {});
  matches = report(matches, "grand", "bea", {});
  const reset = matches.find((match) => match.id === "reset")!;
  assert.equal(bestOf(matches, reset, "qualifier"), 1);
  assert.equal(bestOf(matches, reset, "championship"), 1);
});

test("the championship is single elimination with every match best of three", () => {
  let matches = createBracket(["a", "b", "c", "d", "e", "f", "g", "h"], "championship");
  assert.equal(matches.length, 7);
  assert.ok(matches.every((match) => match.side === "winners"));
  assert.ok(matches.every((match) => bestOf(matches, match, "championship") === 3));
  const names = new Map([..."abcdefgh"].map((id) => [id, id.toUpperCase()]));
  const view = bracketView(matches, names, "championship");
  assert.deepEqual(view.map((side) => side.title), ["Bracket"]);
  assert.deepEqual(view[0].rounds.map((round) => [round.title, round.bestOf]), [["Quarterfinals", 3], ["Semifinals", 3], ["Final", 3]]);

  for (const [id, winner] of [["w-1-0", "a"], ["w-1-1", "d"], ["w-1-2", "b"], ["w-1-3", "c"], ["w-2-0", "a"], ["w-2-1", "b"]] as const) {
    assert.equal(isComplete(matches), false);
    matches = report(matches, id, winner, {});
  }
  assert.equal(champion(matches), null);
  matches = report(matches, "w-3-0", "b", {});
  assert.equal(isComplete(matches), true);
  assert.equal(champion(matches), "b");
  assert.equal(matches.some((match) => match.id === "reset"), false);
  const places = new Map(placements(matches, [..."abcdefgh"]).map((row) => [row.id, row.placement]));
  assert.equal(places.get("b"), 1);
  assert.equal(places.get("a"), 2);
  assert.equal(places.get("c"), 3);
  assert.equal(places.get("d"), 3);
  for (const id of "efgh") assert.equal(places.get(id), 5);
});

test("a championship with byes still finishes", () => {
  let matches = createBracket(["a", "b", "c", "d", "e"], "championship");
  matches = report(matches, "w-1-1", "d", {});
  matches = report(matches, "w-2-0", "a", {});
  matches = report(matches, "w-2-1", "b", {});
  matches = report(matches, "w-3-0", "a", {});
  assert.equal(champion(matches), "a");
  assert.equal(placements(matches, ["a", "b", "c", "d", "e"]).length, 5);
});

test("a best-of-three grand final needs two run wins", async () => {
  const previous = { cwd: process.cwd(), vercel: process.env.VERCEL, url: process.env.UPSTASH_REDIS_REST_URL, kv: process.env.KV_REST_API_URL, redis: process.env.REDIS_URL };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "baby-cup-series-"));
  for (const name of ["VERCEL", "UPSTASH_REDIS_REST_URL", "KV_REST_API_URL", "REDIS_URL", "KV_URL"]) delete process.env[name];
  process.chdir(dir);
  try {
    fs.mkdirSync("data");
    const players = [{ id: "ada", name: "Ada" }, { id: "bea", name: "Bea" }];
    const matches = createBracket(["ada", "bea"]);
    fs.writeFileSync("data/season.json", JSON.stringify({
      players,
      events: { "qualifier-1": { entrants: [{ playerId: "ada" }, { playerId: "bea" }], matches } },
    }));
    const store = await import("../lib/store");
    assert.equal((await store.raceSnapshot("qualifier-1", "w-1-0", "ada"))?.bestOf, 3);
    await store.forfeitRace("qualifier-1", "w-1-0", "bea");
    await store.forfeitRace("qualifier-1", "w-1-0", "bea");
    assert.equal((await store.raceSnapshot("qualifier-1", "grand", "ada"))?.bestOf, 3);

    await store.forfeitRace("qualifier-1", "grand", "bea");
    let grand = await store.raceSnapshot("qualifier-1", "grand", "ada");
    assert.equal(grand?.winnerId, null);
    assert.deepEqual(grand?.wins, { ada: 1, bea: 0 });

    await store.forfeitRace("qualifier-1", "grand", "ada");
    await store.forfeitRace("qualifier-1", "grand", "bea");
    grand = await store.raceSnapshot("qualifier-1", "grand", "ada");
    assert.equal(grand?.winnerId, "ada");
    assert.deepEqual(grand?.scores, { ada: "2", bea: "1" });
    assert.equal(grand?.games.length, 3);
    assert.equal(store.eventState("qualifier-1", await store.readSeason()).complete, true);
  } finally {
    process.chdir(previous.cwd);
    fs.rmSync(dir, { recursive: true, force: true });
    if (previous.vercel !== undefined) process.env.VERCEL = previous.vercel;
    if (previous.url !== undefined) process.env.UPSTASH_REDIS_REST_URL = previous.url;
    if (previous.kv !== undefined) process.env.KV_REST_API_URL = previous.kv;
    if (previous.redis !== undefined) process.env.REDIS_URL = previous.redis;
  }
});
