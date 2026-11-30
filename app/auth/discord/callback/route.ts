import { discordCallbackUrl } from "../../../../lib/discord";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { grantPlayer } from "../../../../lib/auth";
import { accountFromDiscord } from "../../../../lib/store";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const jar = await cookies();
  const expected = jar.get("discord-oauth-state")?.value;
  jar.delete("discord-oauth-state");
  if (!code || !state || !expected || state !== expected) redirect("/login?error=discord-failed");
  const clientId = process.env.DISCORD_CLIENT_ID;
  const secret = process.env.DISCORD_CLIENT_SECRET;
  if (!clientId || !secret || !process.env.ADMIN_PASSWORD) redirect("/login?error=discord");
  const tokenResponse = await fetch("https://discord.com/api/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: secret,
      grant_type: "authorization_code",
      code,
      redirect_uri: discordCallbackUrl(request),
    }),
  }).catch(() => null);
  const token = await tokenResponse?.json().catch(() => null) as { access_token?: string } | null;
  if (!tokenResponse?.ok || !token?.access_token) redirect("/login?error=discord-failed");
  const userResponse = await fetch("https://discord.com/api/users/@me", {
    headers: { Authorization: `Bearer ${token.access_token}` },
  }).catch(() => null);
  const user = await userResponse?.json().catch(() => null) as { id?: string; username?: string; global_name?: string | null } | null;
  if (!userResponse?.ok || !user?.id || !user.username) redirect("/login?error=discord-failed");
  await grantPlayer(await accountFromDiscord({ id: user.id, username: user.username, global_name: user.global_name ?? null }));
  redirect("/me");
}
