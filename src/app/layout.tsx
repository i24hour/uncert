import { currentUser, loginEnabled } from "@/lib/session";
import { siteUrl } from "@/lib/seo";
import type { Metadata } from "next";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/fraunces/wght-italic.css";
import "@fontsource-variable/outfit";
import "@fontsource/ibm-plex-mono/400.css";
import Link from "next/link";
import { LinkPending } from "@/components/link-pending";
import { NavLink } from "@/components/nav-link";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Uncertainty",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full">
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <div className="shell">
          <header className="site-header">
            <Link className="brand" href="/">
              <svg width="25" height="25" viewBox="0 0 24 24" aria-hidden="true">
                <rect width="20" height="20" x="2" y="2" rx="5" fill="currentColor" />
                {[7, 12, 17].map(n => <circle key={n} cx={n} cy={n} r="1.8" fill="white" />)}
              </svg>
              Uncertainty<LinkPending />
            </Link>
            <nav className="site-nav">
              <NavLink className="help" href="/profiles">Profiles</NavLink>
              <NavLink className="help" href="/rules">How it works</NavLink>
            </nav>
            {loginEnabled && <NavLink className="button login" href="/account">
              {/* If the database is unreachable the page itself reports it. */}
              {await currentUser().catch(() => null) ? "Account" : "Sign in"}
            </NavLink>}
          </header>
          {children}
        </div>
      </body>
    </html>
  );
}
