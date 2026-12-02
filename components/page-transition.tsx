"use client";

import { usePathname } from "next/navigation";
import { ViewTransition } from "react";

// Keyed by route, so each navigation is an exit/enter pair. Search-param
// changes and server refreshes keep the key and don't animate.
export function PageTransition({ children }: { children: React.ReactNode }) {
  return <ViewTransition key={usePathname()} enter="page-enter" exit="page-exit" default="none">{children}</ViewTransition>;
}
