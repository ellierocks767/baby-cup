import assert from "node:assert/strict";
import { test } from "node:test";
import { discordCallbackUrl } from "../lib/discord";

test("the Discord callback uses the configured public origin", () => {
  const previous = process.env.DISCORD_ORIGIN;
  process.env.DISCORD_ORIGIN = "https://baby-cup.example";
  try {
    const request = new Request("http://localhost:3000/auth/discord/start", {
      headers: { host: "localhost:3000", "x-forwarded-proto": "http" },
    });
    assert.equal(discordCallbackUrl(request), "https://baby-cup.example/auth/discord/callback");
  } finally {
    if (previous === undefined) delete process.env.DISCORD_ORIGIN;
    else process.env.DISCORD_ORIGIN = previous;
  }
});

test("without a configured origin the callback follows the forwarded host", () => {
  const previous = process.env.DISCORD_ORIGIN;
  delete process.env.DISCORD_ORIGIN;
  try {
    const request = new Request("http://localhost:3000/auth/discord/callback", {
      headers: { host: "baby-cup.example", "x-forwarded-proto": "https" },
    });
    assert.equal(discordCallbackUrl(request), "https://baby-cup.example/auth/discord/callback");
  } finally {
    if (previous !== undefined) process.env.DISCORD_ORIGIN = previous;
  }
});
