import fs from "node:fs";
import path from "node:path";
import type { Database } from "./store";

const file = path.join(process.cwd(), "data", "season.json");
const key = process.env.BABY_CUP_SEASON_KEY || "baby-cup:season";
const compareAndSet = `
local current = redis.call("GET", KEYS[1])
if (current or "") ~= ARGV[1] then return 0 end
redis.call("SET", KEYS[1], ARGV[2])
return 1
`;

function envValue(name: string) {
  return process.env[name]?.trim().replace(/^['"]|['"]$/g, "") ?? "";
}

function remoteStorage() {
  let url = envValue("UPSTASH_REDIS_REST_URL") || envValue("KV_REST_API_URL");
  let token = envValue("UPSTASH_REDIS_REST_TOKEN") || envValue("KV_REST_API_TOKEN");
  const redisUrl = url.startsWith("redis://") || url.startsWith("rediss://") ? url : envValue("REDIS_URL") || envValue("KV_URL");
  if (redisUrl.startsWith("redis://") || redisUrl.startsWith("rediss://")) {
    const parsed = new URL(redisUrl);
    token = token || decodeURIComponent(parsed.password);
    url = `https://${parsed.hostname}`;
  }
  url = url.replace(/\/$/, "");
  if (url.startsWith("https://") && token) return { url, token };
  return null;
}

function storageRequired() {
  if (!remoteStorage()) throw new Error("Baby Cup shared storage is not configured");
}

export async function storageStatus() {
  const config = remoteStorage();
  if (!config) return process.env.VERCEL === "1" ? "unconfigured" : "local";
  try {
    const pong = await redis<string>(config, ["PING"]);
    return pong === "PONG" ? "redis" : "unreachable";
  } catch {
    return "unreachable";
  }
}

async function redis<T>(config: { url: string; token: string }, command: (string | number)[]) {
  const response = await fetch(config.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
    redirect: "error",
  }).catch(() => null);
  if (!response?.ok) throw new Error("Baby Cup shared storage is unavailable");
  const payload = await response.json() as { result: T; error?: string };
  if (payload.error) throw new Error("Baby Cup shared storage command failed");
  return payload.result;
}

function blank(): Database {
  return { players: [], events: {} };
}

function validate(value: unknown): Database {
  const data = value as Database;
  if (!data || !Array.isArray(data.players) || !data.events || typeof data.events !== "object" || Array.isArray(data.events)) {
    throw new Error("Baby Cup season data is invalid");
  }
  return data;
}

function encode(data: Database) {
  return Buffer.from(JSON.stringify(data)).toString("base64");
}

function decodeStored(value: unknown): Database {
  if (value == null || value === "") return blank();
  if (typeof value === "object") return validate(value);
  if (typeof value !== "string") throw new Error("Baby Cup season data is invalid");
  try {
    const decoded = Buffer.from(value, "base64").toString("utf8");
    if (decoded.startsWith("{")) return validate(JSON.parse(decoded));
  } catch { /* An older value may be plain JSON. */ }
  return validate(JSON.parse(value));
}

function readLocal() {
  try {
    return validate(JSON.parse(fs.readFileSync(file, "utf8")));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return blank();
    throw error;
  }
}

export async function readSeason(): Promise<Database> {
  const config = remoteStorage();
  if (!config) return process.env.VERCEL === "1" ? blank() : readLocal();
  try {
    return decodeStored(await redis<unknown>(config, ["GET", key]));
  } catch (error) {
    console.error(error);
    return blank();
  }
}

export async function updateSeason<T>(update: (data: Database) => T): Promise<T> {
  const config = remoteStorage();
  if (!config) {
    if (process.env.VERCEL === "1") storageRequired();
    const data = readLocal();
    const result = update(data);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const temporary = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(data, null, 2));
    fs.renameSync(temporary, file);
    return result;
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const previous = await redis<unknown>(config, ["GET", key]);
    const data = decodeStored(previous);
    const result = update(data);
    const saved = await redis<number>(config, ["EVAL", compareAndSet, 1, key, typeof previous === "string" ? previous : "", encode(data)]);
    if (saved === 1) return result;
  }
  throw new Error("The season changed while saving. Try again.");
}

export async function readSharedValue(name: string) {
  const config = remoteStorage();
  if (!config) return null;
  const value = await redis<unknown>(config, ["GET", `${key}:${name}`]);
  if (typeof value === "string") return value;
  return value == null ? null : JSON.stringify(value);
}

export async function writeSharedValue(name: string, value: string) {
  const config = remoteStorage();
  if (!config) return;
  await redis(config, ["SET", `${key}:${name}`, value]);
}
