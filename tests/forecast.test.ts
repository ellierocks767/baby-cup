import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
const run = (player: string, seconds: number, date: string) => ({
  category: "any", level: null, values: {}, date, submitted: null,
  system: { platform: "4p9z06rn" }, times: { primary_t: seconds },
  players: { data: [{ id: player, names: { international: player } }] },
});

test("projected entrants are contenders on runs from the past six months", async () => {
  process.chdir(fs.mkdtempSync(path.join(os.tmpdir(), "baby-cup-forecast-")));
  for (const name of ["VERCEL", "KV_REST_API_URL", "UPSTASH_REDIS_REST_URL", "REDIS_URL", "KV_URL"]) delete process.env[name];
  const runs = [
    run("v81k1wrj", 3000, daysAgo(30)), // coolestto, the pace reference
    run("retired", 3000, daysAgo(3 * 365)), // fast, but last ran three years ago
    run("returning", 2900, daysAgo(4 * 365)), // an old record...
    run("returning", 3600, daysAgo(60)), // ...and a slower run this year
    run("steady", 3300, daysAgo(100)),
    run("lapsed", 3100, daysAgo(250)), // ran this year, but not in the last six months
    run("casual", 4300, daysAgo(20)), // recent, but far off the pace
  ];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request) => {
    const query = new URL(String(url)).searchParams;
    return Response.json({ data: query.get("platform") === "4p9z06rn" ? runs : [], pagination: { links: [] } });
  }) as typeof fetch;
  try {
    const { forecastEntrants } = await import("../lib/src");
    const field = await forecastEntrants(new Set(["v81k1wrj"]), 16);
    assert.deepEqual(field.map(({ srcId }) => srcId), ["steady", "returning"]);
    assert.equal(field[1].ratio, 1.2);
  } finally {
    globalThis.fetch = original;
  }
});
