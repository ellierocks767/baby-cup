import { headers } from "next/headers";

export async function canVerifySpeedrunProfile() {
  const request = await headers();
  const host = request.get("host") ?? "";
  return request.get("x-forwarded-proto") === "https"
    || (process.env.NODE_ENV === "development" && /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host));
}

export async function verifySpeedrunProfile(apiKey: string) {
  if (!/^[a-zA-Z0-9]{1,250}$/.test(apiKey)) throw new Error("Enter your Speedrun.com API key");

  const response = await fetch("https://www.speedrun.com/api/v1/profile", {
    method: "GET",
    headers: { Accept: "application/json", "X-API-Key": apiKey },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);

  if (response?.status === 401 || response?.status === 403) {
    throw new Error("Speedrun.com rejected that API key");
  }
  if (!response?.ok) throw new Error("Speedrun.com is unavailable. Try again shortly.");

  const profile = await response.json().catch(() => null) as { data?: { id?: unknown; names?: { international?: unknown } } } | null;
  const id = profile?.data?.id;
  const name = profile?.data?.names?.international;
  if (typeof id !== "string" || !id || typeof name !== "string" || !name) {
    throw new Error("Speedrun.com did not return a profile");
  }
  return { id, name };
}
