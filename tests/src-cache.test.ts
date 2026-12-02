import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

test("a cold server shows the stale shared all-time table while Speedrun.com refreshes", async () => {
  process.chdir(fs.mkdtempSync(path.join(os.tmpdir(), "baby-cup-src-")));
  for (const name of ["VERCEL", "KV_REST_API_URL", "REDIS_URL", "KV_URL"]) delete process.env[name];
  process.env.UPSTASH_REDIS_REST_URL = "https://redis.test";
  process.env.UPSTASH_REDIS_REST_TOKEN = "token";
  const row = { id: "ada", name: "Ada", weblink: null, performance: 400, participation: 25, activity: 30, total: 455, runs: [], categories: [], years: [] };
  const stale = JSON.stringify({ fetchedAt: Date.now() - 48 * 60 * 60 * 1000, rows: [row] });

  const requests: string[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    requests.push(String(url));
    if (String(url) !== "https://redis.test") throw new Error("Speedrun.com is offline");
    const [command, key] = JSON.parse(String(init?.body)) as string[];
    const result = command === "GET" && key.endsWith(":src-performance-v6") ? stale : null;
    return Response.json({ result });
  }) as typeof fetch;
  try {
    const { allTime } = await import("../lib/src");
    const rows = await allTime();
    assert.equal(rows.find(({ id }) => id === "ada")?.total, 455);
    assert.ok(requests.some((url) => url.includes("speedrun.com")), "a background refresh starts");
  } finally {
    globalThis.fetch = original;
  }
});
