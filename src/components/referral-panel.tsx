"use client";

import Link from "next/link";

import { type FormEvent, useRef, useState } from "react";
import type { PoolEntry } from "@/lib/types";

type Props = {
  pool: PoolEntry[];
  registeredCode: string | null;
};

export function ReferralPanel({ pool, registeredCode }: Props) {
  const [code, setCode] = useState(registeredCode);
  const [status, setStatus] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const entry = pool.find(item => item.referralCode === code);
  const url = entry ? `${window.location.origin}/?ref=${entry.referralCode}` : "";

  function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = String(new FormData(event.currentTarget).get("wallet")).trim();
    const match = pool.find(item => item.address === address ||
      (/^0x/i.test(address) && item.address.toLowerCase() === address.toLowerCase()));
    setCode(match?.referralCode ?? null);
    setStatus(match ? "" : "Address not found. Check the address or register above.");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("Link copied.");
    } catch {
      input.current?.select();
      setStatus("Select and copy the link above.");
    }
  }

  async function share() {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: "Uncertainty", text: "Join the free hourly draw.", url });
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) await copy();
    }
  }

  return (
    <details className="referrals" open={Boolean(registeredCode)}>
      <summary>Invite friends <span>{entry ? `${entry.referralCount} joined` : "Get referral link"}</span></summary>
      {entry ? (
        <>
          <p>Share this link for <b>{entry.truncated}</b>. Each new wallet registered through it counts once.</p>
          <Link className="profile-link" href={`/profiles/${entry.id}`}>View profile →</Link>
          <input ref={input} aria-label="Referral link" readOnly value={url} onFocus={e => e.target.select()} />
          <div className="ref-actions">
            <button type="button" onClick={copy}>Copy link</button>
            <button type="button" onClick={share}>Share</button>
            <button type="button" onClick={() => { setCode(null); setStatus(""); }}>Change wallet</button>
          </div>
        </>
      ) : (
        <form onSubmit={lookup}>
          <p>Already registered? Enter your public wallet address to find your link and referral count.</p>
          <input name="wallet" aria-label="Registered wallet address" placeholder="Public wallet address"
            autoComplete="off" spellCheck={false} required maxLength={120} />
          <button>Get my link</button>
        </form>
      )}
      <p role="status">{status}</p>
    </details>
  );
}
