"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AuthLink } from "./auth-dialog";

export function SiteHeader({ name }: { name: string | null }) {
  const pathname = usePathname();

  return (
    <header className="header">
      <div className="wrap header-inner">
        <Link className="brand" href="/">
          {/* The home hero already shows the bottle. */}
          {pathname === "/" ? null : <img className="brand-icon" src="/lsw/baby-bottle-blue.svg" alt="" width={38} height={38} />}
          <img className="brand-wordmark" src="/lsw/baby-cup-wordmark.webp" alt="Baby Cup" width={244} height={60} />
        </Link>
        <nav aria-label="Main navigation">
          <Link href="/rules" aria-current={pathname === "/rules" ? "page" : undefined}>Rules</Link>
          <Link href="/schedule" aria-current={pathname === "/schedule" ? "page" : undefined}>Schedule</Link>
          <Link href="/bracket" aria-current={pathname === "/bracket" ? "page" : undefined}>Bracket</Link>
          <Link href="/standings" aria-current={pathname === "/standings" ? "page" : undefined}>Standings</Link>
          <Link href="/twitch" aria-current={pathname === "/twitch" ? "page" : undefined}>Twitch</Link>
          {name ? <Link href="/me" aria-current={pathname === "/me" ? "page" : undefined}>{name}</Link> : <AuthLink>Log in</AuthLink>}
        </nav>
      </div>
    </header>
  );
}
