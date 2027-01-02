"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { LinkPending } from "./link-pending";

/** A header link. Tapping it again while its page is open or loading does nothing, instead of restarting the load. */
export function NavLink({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  const current = usePathname() === href;
  return (
    <Link href={href} className={className} aria-current={current ? "page" : undefined}
      onNavigate={event => { if (current) event.preventDefault(); }}>
      {children}<LinkPending />
    </Link>
  );
}
