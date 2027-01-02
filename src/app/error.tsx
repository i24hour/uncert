"use client";

import Link from "next/link";

export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return (
    <main id="main" className="account">
      <h1>Try <em>again.</em></h1>
      <p>This page could not be loaded. Check your internet connection.</p>
      <button type="button" className="button" onClick={() => retry()}>Try again</button>
      <Link className="help" href="/">Back to the draw</Link>
    </main>
  );
}
