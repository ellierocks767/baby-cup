"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { ViewTransition } from "react";
import { AuthLink } from "./auth-dialog";

function Pending() {
  const { pending } = useLinkStatus();
  return <span aria-hidden="true" className={pending ? "nav-pending is-pending" : "nav-pending"} />;
}

function NavLink({ href, pathname, children }: { href: string; pathname: string; children: React.ReactNode }) {
  const current = pathname === href;
  return (
    <Link href={href} aria-current={current ? "page" : undefined}>
      {children}
      {current ? <ViewTransition name="nav-indicator"><span aria-hidden="true" className="nav-indicator" /></ViewTransition> : <Pending />}
    </Link>
  );
}

export function SiteHeader({ name }: { name: string | null }) {
  const pathname = usePathname();

  return (
    <header className="header">
      <div className="wrap header-inner">
        <Link className="brand" href="/">
          {pathname === "/" ? null : <img className="brand-icon" src="/lsw/baby-bottle-blue.svg" alt="" width={38} height={38} />}
          <img className="brand-wordmark" src="/lsw/baby-cup-wordmark.webp" alt="Baby Cup" width={244} height={60} />
        </Link>
        <nav aria-label="Main navigation">
          <NavLink href="/rules" pathname={pathname}>Rules</NavLink>
          <NavLink href="/schedule" pathname={pathname}>Schedule</NavLink>
          <NavLink href="/bracket" pathname={pathname}>Bracket</NavLink>
          <NavLink href="/standings" pathname={pathname}>Standings</NavLink>
          <NavLink href="/twitch" pathname={pathname}>Twitch</NavLink>
          {name ? <NavLink href="/me" pathname={pathname}>{name}</NavLink> : <AuthLink>Log in</AuthLink>}
        </nav>
      </div>
    </header>
  );
}
