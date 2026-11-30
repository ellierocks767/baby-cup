import assert from "node:assert/strict";
import { test } from "node:test";
import { readSeason, updateSeason } from "../lib/season-storage";

test("Vercel without Redis shows an empty season and refuses to save", async () => {
  const previous = {
    vercel: process.env.VERCEL,
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  };
  process.env.VERCEL = "1";
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  try {
    assert.deepEqual(await readSeason(), { players: [], events: {} });
    await assert.rejects(() => updateSeason(() => 1), /shared storage is not configured/);
    process.env.UPSTASH_REDIS_REST_URL = "https://127.0.0.1:9";
    process.env.UPSTASH_REDIS_REST_TOKEN = "not-a-token";
    assert.deepEqual(await readSeason(), { players: [], events: {} });
  } finally {
    if (previous.vercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = previous.vercel;
    if (previous.url === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = previous.url;
    if (previous.token === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = previous.token;
  }
});
