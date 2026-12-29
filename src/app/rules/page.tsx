import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Rules — Uncertainty",
  description: "How entry, the hourly draw, and the recorded $1 award work.",
};

export default function RulesPage() {
  return (
    <main id="main" className="rules">
      <p className="kicker">How it works</p>
      <h1>Rules of the hour</h1>
      <p className="lede">
        Uncertainty is a public hourly draw. It records a winner. It does not move
        money.
      </p>
      <ol>
        <li>
          Entry is a public address only. Bitcoin, Ethereum and other EVM chains, and
          Solana are accepted.
        </li>
        <li>
          The site never asks for a wallet connection, a signature, a private key, or a
          seed phrase. Those inputs are rejected.
        </li>
        <li>Each address may enter once. After that it stays in the pool.</li>
        <li>
          Each clock hour, one address from the current pool is selected. Hours follow
          UTC. If the pool is empty, that hour is skipped.
        </li>
        <li>
          The selected address is recorded as the winner of that hour, with a $1 award
          shown on the site. No cryptocurrency is sent, and no payment service is
          called.
        </li>
        <li>
          Sample addresses and sample winners are labeled in the pool and in the
          history so they are not mistaken for visitor entries.
        </li>
      </ol>
      <p>
        <Link className="button" href="/">
          Return to the draw
        </Link>
      </p>
    </main>
  );
}
