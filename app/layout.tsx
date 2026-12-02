import type { Metadata } from "next";
import Link from "next/link";
import { AuthDialog } from "../components/auth-dialog";
import { PageTransition } from "../components/page-transition";
import { SiteHeader } from "../components/site-header";
import { playerCookie } from "../lib/auth";
import { playerName } from "../lib/store";
import "./style.css";

export const metadata: Metadata = {
  title: "Baby Cup | LEGO Star Wars: The Video Game",
  description: "A tournament series for LEGO Star Wars: The Video Game. Double-elimination qualifiers and a best-of-three championship.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const id = await playerCookie();
  // Browserpass can add an attribute to the document before React hydrates.
  return (
    <html lang="en" suppressHydrationWarning={process.env.NODE_ENV === "development"}>
      <body>
        <SiteHeader name={id ? await playerName(id) : null} />
        <AuthDialog />
        <PageTransition>{children}</PageTransition>
        <footer className="wrap footer"><a href="https://www.speedrun.com/lsw">LSW1 leaderboards on Speedrun.com ↗</a><Link href="/admin">Organizer</Link></footer>
      </body>
    </html>
  );
}
