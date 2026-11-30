import { discordCallbackUrl } from "../../../../lib/discord";
import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function GET(request: Request) {
  const clientId = process.env.DISCORD_CLIENT_ID;
  const secret = process.env.DISCORD_CLIENT_SECRET;
  if (!clientId || !secret || !process.env.ADMIN_PASSWORD) redirect("/login?error=discord");
  const state = randomBytes(16).toString("hex");
  const callback = new URL(discordCallbackUrl(request));
  const host = request.headers.get("host");
  if (process.env.DISCORD_ORIGIN && (host !== callback.host || request.headers.get("x-forwarded-proto") === "http" && callback.protocol === "https:")) {
    redirect(new URL("/auth/discord/start", callback).href);
  }
  (await cookies()).set("discord-oauth-state", state, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 600, secure: callback.protocol === "https:" });
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: callback.href,
    scope: "identify",
    state,
  });
  redirect(`https://discord.com/oauth2/authorize?${params}`);
}
