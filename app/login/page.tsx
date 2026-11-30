import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { playerCookie } from "../../lib/auth";
import { playerRecord } from "../../lib/store";

export const metadata: Metadata = { title: "Log in | Baby Cup" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const id = await playerCookie();
  if (id && await playerRecord(id)) redirect("/me");
  const { error } = await searchParams;
  return (
    <main className="wrap section">
      <h1>Log in</h1>
      {error === "discord" ? <p role="alert">Discord login is unavailable on this server.</p> : null}
      {error === "discord-failed" ? <p role="alert">Discord sign-in ended before it could finish. Try again.</p> : null}
      <a className="discord-button" href="/auth/discord/start">Sign in with Discord</a>
    </main>
  );
}
