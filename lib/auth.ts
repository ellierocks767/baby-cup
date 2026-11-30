import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

function password() {
  return process.env.ADMIN_PASSWORD || null;
}

const sessionCookie = { httpOnly: true, sameSite: "lax" as const, path: "/", secure: process.env.VERCEL === "1" };

function token(value: string) {
  return createHmac("sha256", value).update("baby-cup-admin").digest("hex");
}

export function adminConfigured() {
  return password() !== null;
}

export async function isAdmin() {
  const value = password();
  const cookie = (await cookies()).get("baby-cup-admin")?.value;
  if (!value || !cookie) return false;
  const expected = Buffer.from(token(value));
  const actual = Buffer.from(cookie);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function grantAdmin() {
  const value = password();
  if (!value) return;
  (await cookies()).set("baby-cup-admin", token(value), sessionCookie);
}

function playerToken(id: string) {
  return createHmac("sha256", password() ?? "").update(`player:${id}`).digest("hex");
}

export async function playerCookie() {
  const value = password();
  const cookie = (await cookies()).get("baby-cup-player")?.value;
  if (!value || !cookie) return null;
  const dot = cookie.lastIndexOf(".");
  if (dot < 0) return null;
  const id = cookie.slice(0, dot);
  const signature = Buffer.from(cookie.slice(dot + 1));
  const expected = Buffer.from(playerToken(id));
  if (signature.length !== expected.length || !timingSafeEqual(signature, expected)) return null;
  return id;
}

export async function grantPlayer(id: string) {
  const value = password();
  if (!value) return;
  (await cookies()).set("baby-cup-player", `${id}.${playerToken(id)}`, sessionCookie);
}

export async function clearPlayer() {
  (await cookies()).delete("baby-cup-player");
}
