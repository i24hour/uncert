"use client";

import Link from "next/link";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FIRST_DRAW, FIRST_DRAW_MS, launchCountdown } from "@/lib/hours";
import { ReferralPanel } from "./referral-panel";
import { referralCode } from "@/lib/referrals";
import { chainLabel, formatHour } from "@/lib/labels";
import { EntryForm } from "./entry-form";
import { LinkPending } from "./link-pending";
import type { DrawState } from "@/lib/types";

type DrawAppProps = {
  initialState: DrawState;
  signedIn: boolean;
  myEntryId: number | null;
  loginEnabled: boolean;
};

export function DrawApp({ initialState, signedIn, myEntryId, loginEnabled }: DrawAppProps) {
  const [state, setState] = useState(initialState);
  const [registeredCode, setRegisteredCode] = useState<string | null>(null);
  useEffect(() => {
    const code = referralCode(new URLSearchParams(window.location.search).get("ref"));
    if (code) {
      try { sessionStorage.setItem("uncert.invite", code); } catch { /* The URL still works. */ }
    }
  }, []);

  const [now, setNow] = useState(() => new Date(initialState.now).getTime());
  const drawnHour = useRef<string | null>(null);

  const loadState = useCallback(async () => {
    try {
      const response = await fetch("/api/state", { cache: "no-store" });
      if (response.ok) setState((await response.json()) as DrawState);
    } catch { /* Offline: the next refresh tries again. */ }
  }, []);

  useEffect(() => {
    const offset = Date.parse(state.now) - Date.now();
    const tick = window.setInterval(() => setNow(Date.now() + offset), 250);
    const refresh = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadState();
    }, 20000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void loadState();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [loadState, state.now]);

  const remaining = Math.max(0, new Date(state.nextDrawAt).getTime() - now);
  const countdown = useMemo(() => formatCountdown(remaining), [remaining]);

  useEffect(() => {
    if (remaining !== 0) return;
    if (drawnHour.current === state.nextDrawAt) return;
    drawnHour.current = state.nextDrawAt;
    void loadState();
  }, [remaining, state.nextDrawAt, loadState]);

  const launching = Date.parse(state.now) < FIRST_DRAW_MS;
  const count = state.pool.length;
  const latest = state.latestWinner;
  return (
    <main id="main" className="draw">
      <div className="dice" aria-hidden="true" />
      <h1>Pure <em>luck.</em></h1>
      <p className="lede">Do nothing and still have a chance to win.{!signedIn && <><br />Enter once for free to join every hourly draw.</>}</p>

      {launching && (
        <section className="launch" aria-label="Event countdown">
          <p>First draw · <time dateTime={FIRST_DRAW}>5 Jan 2027 · 12:00 AM IST</time></p>
          <div role="timer" aria-label="Time until the first draw">
            {launchCountdown(remaining).map((value, i) => (
              <div key={i}>{value}<span>{["Days", "Hours", "Minutes", "Seconds"][i]}</span></div>
            ))}
          </div>
        </section>
      )}

      {signedIn && (
        <p className="my-entry">
          {myEntryId ? <>
            Your wallet is in the draw.
            <Link className="button" href={`/profiles/${myEntryId}`}>View Player #{myEntryId}<LinkPending /></Link>
          </> : <>
            You have not entered yet.
            <Link className="button" href="/account">Add your wallet<LinkPending /></Link>
          </>}
        </p>
      )}

      {!signedIn && (
        <>
          <EntryForm loginEnabled={loginEnabled} onSaved={(next, code) => {
            setState(next);
            setRegisteredCode(code);
          }} />
          <ReferralPanel key={registeredCode} pool={state.pool} registeredCode={registeredCode} />
        </>
      )}

      <dl className="stats">
        {!launching && <div><dt>Next draw</dt><dd role="timer">{countdown}</dd></div>}
        <div><dt>Entries</dt><dd>{count}</dd></div>
      </dl>
      <p className="note">Each address can win once every 24 hours. $1 recorded for each winner. No money is sent.</p>

      <section aria-label="Draw details">
        <details>
          <summary>Winners <span>{latest?.truncated ?? "No winners yet"}</span></summary>
          {!latest && <p>The first winner will appear here after a draw with entries.</p>}
          <ul>
            {state.history.map(winner => (
              <li key={winner.hourStart}>
                <span>{formatHour(winner.drawnAt, "Asia/Kolkata")} · {chainLabel(winner.chain)}</span>
                <code>{winner.address}</code>
              </li>
            ))}
          </ul>
        </details>
        <details>
          <summary>Entry pool <span>{count} {count === 1 ? "address" : "addresses"}</span></summary>
          {!count && <p>Be the first to enter. Empty draws are skipped.</p>}
          <ul>
            {state.pool.map(entry => (
              <li key={entry.id}>
                  <Link href={`/profiles/${entry.id}`} prefetch={false}>
                    <span>{chainLabel(entry.chain)} · View profile →</span>
                    <code>{entry.address}</code>
                  </Link>
                </li>
            ))}
          </ul>
        </details>
      </section>
    </main>
  );
}

function formatCountdown(ms: number): string {
  const total = Math.ceil(ms / 1000);
  return [Math.floor(total / 60), total % 60].map(n => String(n).padStart(2, "0")).join(":");
}
