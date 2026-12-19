import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Mono, Outfit } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

const plex = IBM_Plex_Mono({
  variable: "--font-plex",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: "Uncertainty — the hourly draw",
  description:
    "Submit a public crypto address. Each hour, one address is selected and a $1 award is recorded on this site.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${outfit.variable} ${plex.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <div className="shell">
          <header className="site-header">
            <Link className="brand" href="/">
              Uncertainty
            </Link>
            <nav className="nav" aria-label="Primary">
              <Link href="/">Draw</Link>
              <Link href="/rules">Rules</Link>
            </nav>
          </header>
          {children}
          <footer className="site-footer">
            <p>Public addresses only. The $1 award is recorded here; no crypto is sent.</p>
            <Link href="/rules">How the hour works</Link>
          </footer>
        </div>
      </body>
    </html>
  );
}
