import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
type Options = { platform?: string; category?: string; players?: string[]; mode?: "solo" | "coop" };
const run = (player: string, seconds: number, date: string, { platform = "4p9z06rn", category = "any", players = [player], mode = "solo" }: Options = {}) => ({
  category, level: null, values: { platform: platform === "8gej2n93" ? "pc" : "gcn", mode }, date, submitted: null,
  system: { platform }, times: { primary_t: seconds },
  players: { data: players.map((id) => ({ id, names: { international: id } })) },
});
const variables = { data: [
  { id: "platform", name: "Platform", values: { values: { gcn: { label: "GCN" }, pc: { label: "PC" } } } },
  { id: "mode", name: "Solo/Co-op", values: { values: { solo: { label: "Solo" }, coop: { label: "Co-op" } } } },
] };
const categories = [
  { id: "any", name: "Any%", type: "per-game", miscellaneous: false, variables },
  { id: "nooob", name: "No OoB", type: "per-game", miscellaneous: true, variables },
];

test("projected entrants are contenders on recent Any% pace, counting co-op and PC", async () => {
  process.chdir(fs.mkdtempSync(path.join(os.tmpdir(), "baby-cup-forecast-")));
  for (const name of ["VERCEL", "KV_REST_API_URL", "UPSTASH_REDIS_REST_URL", "REDIS_URL", "KV_URL"]) delete process.env[name];
  const runs = [
    run("v81k1wrj", 3000, daysAgo(30)), // coolestto, the pace reference
    run("retired", 3000, daysAgo(3 * 365)), // fast, but last ran three years ago
    run("returning", 2900, daysAgo(4 * 365)), // an old record...
    run("returning", 3600, daysAgo(60)), // ...and a slower run this year
    run("steady", 3300, daysAgo(100)),
    run("lapsed", 3100, daysAgo(600)), // ran last year, but not in the last 18 months
    run("casual", 4300, daysAgo(20)), // recent, but far off the pace
    run("pc", 3185, daysAgo(10), { platform: "8gej2n93" }), // 3300 once PC loads are added back
    run("teamA", 3150, daysAgo(10), { players: ["teamA", "teamB"], mode: "coop" }),
    run("teamB", 3500, daysAgo(40)), // a solo GameCube Any% outranks a co-op one
    run("pc", 3000, daysAgo(5), { players: ["pc", "teamB"], mode: "coop" }), // a faster co-op doesn't replace a solo PC run
    run("mixed", 3600, daysAgo(15)), // a slower GameCube Any%...
    run("mixed", 3200, daysAgo(30), { platform: "8gej2n93" }), // ...doesn't hide a faster PC one (3315)
    run("x7zmyq08", 3300, daysAgo(700), { players: ["x7zmyq08", "partner"], mode: "coop" }), // a past Baby Cup entrant on their lifetime best
    run("lead", 3200, daysAgo(10), { players: ["lead", "carried"], mode: "coop" }), // only player 1 takes a co-op time
    run("oob", 2500, daysAgo(10), { category: "nooob" }), // miscellaneous boards don't count
  ];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request) => {
    const address = new URL(String(url));
    if (address.pathname.endsWith("/categories")) return Response.json({ data: categories });
    const platform = address.searchParams.get("platform");
    return Response.json({ data: runs.filter((item) => item.system.platform === platform), pagination: { links: [] } });
  }) as typeof fetch;
  try {
    const { forecastEntrants } = await import("../lib/src");
    const field = await forecastEntrants(new Set(["v81k1wrj"]), 16);
    assert.deepEqual(field.map(({ srcId }) => srcId), ["teamA", "lead", "pc", "steady", "x7zmyq08", "mixed", "teamB", "returning"]);
    assert.equal(field.find(({ srcId }) => srcId === "pc")?.ratio, 1.1);
    assert.equal(field.find(({ srcId }) => srcId === "returning")?.ratio, 1.2);
    assert.equal(field.find(({ srcId }) => srcId === "mixed")?.ratio, 1.105);
  } finally {
    globalThis.fetch = original;
  }
});
