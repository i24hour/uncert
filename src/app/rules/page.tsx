import { pageMetadata } from "@/lib/seo";
import Link from "next/link";

export const metadata = pageMetadata(
  "/rules",
  "Hourly Draw Rules and Eligibility | Uncertainty",
  "Learn how to enter Uncertainty, which wallet networks are supported, how winners are selected and how the 24-hour limit works.",
);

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
          Choose BNB Smart Chain (BNB), TRON, Solana (SOL) or Ethereum and enter
          a public address. Ethereum and BNB Smart Chain both use 0x addresses.
          Choose the network you use. The same address can enter only once across networks.
        </li>
        <li>
          You need to sign in to enter. Each account can enter one wallet, so choose
          the address you want to keep. Your wallet address and network appear publicly.
          Your name and email are stored with your entry and excluded from the public lists.
        </li>
        <li>
          The site never asks for a wallet connection, a signature, a private key, or a
          seed phrase. Those inputs are rejected.
        </li>
        <li>
          Every registered wallet has a public referral link and count. Share the link
          to get credit when a new wallet registers in the same browser tab. Clicks and
          repeat registrations do not count. Referrals never change the draw.
        </li>
        <li>Each distinct public address gets one chance per hour and can win once
          every 24 hours. After a win it sits out the next 23 draws, then rejoins
          automatically. We do not verify identity or who owns
          an address. Entries made before the one-wallet rule stay in the pool.</li>
        <li>
          The first draw is at midnight on 5 January 2027, India time (IST). Early entries count. Draws repeat every hour on the hour. The server
          uses a secure random number generator to pick one address submitted before
          the cutoff that has not won in the last 24 hours. With 100 eligible addresses,
          each has a 1 in 100 chance. Wallet balance, network and entry order have no
          influence.
        </li>
        <li>
          The selected address is recorded as the winner of that hour, with a $1 award
          shown on the site. No cryptocurrency is sent, and no payment service is
          called.
        </li>
        <li>
          Hours with no eligible address are skipped. The first visit or entry after the hour triggers
          any outstanding draws. Demo entries are excluded.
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
