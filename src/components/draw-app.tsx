"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FIRST_DRAW, FIRST_DRAW_MS, launchCountdown } from "@/lib/hours";
import { chainLabel, formatHour } from "@/lib/labels";
import type { DrawState } from "@/lib/types";

type DrawAppProps = {
  initialState: DrawState;
};

export function DrawApp({ initialState }: DrawAppProps) {
  const [state, setState] = useState(initialState);
  const [address, setAddress] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(
    null,
  );
  const [now, setNow] = useState(() => new Date(initialState.now).getTime());
  const drawnHour = useRef<string | null>(null);

  const loadState = useCallback(async () => {
    const response = await fetch("/api/state", { cache: "no-store" });
    if (!response.ok) return;
    const next = (await response.json()) as DrawState;
    setState(next);
  }, []);

  useEffect(() => {
    const offset = Date.parse(state.now) - Date.now();
    const tick = window.setInterval(() => setNow(Date.now() + offset), 250);
    const refresh = window.setInterval(() => {
      void loadState();
    }, 20000);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(refresh);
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

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch("/api/entries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ address }),
      });
      const payload = (await response.json()) as {
        error?: string;
        state?: DrawState;
      };
      if (!response.ok) {
        setMessage({
          kind: "error",
          text: payload.error ?? "That address could not be entered.",
        });
        if (response.status === 400) setAddress("");
        return;
      }
      if (payload.state) setState(payload.state);
      setAddress("");
      setMessage({
        kind: "ok",
        text: "Address entered. It stays in the pool and can win once every 24 hours.",
      });
    } catch {
      setMessage({
        kind: "error",
        text: "The draw could not be reached. Try again in a moment.",
      });
    } finally {
      setPending(false);
    }
  }

  const launching = Date.parse(state.now) < FIRST_DRAW_MS;
  const count = state.pool.length;
  const latest = state.latestWinner;
  return (
    <main id="main" className="draw">
      <div className="dice" aria-hidden="true" />
      <h1>Pure <em>luck.</em></h1>
      <p className="lede">Do nothing and still have a chance to win.<br />Enter once for free to join every hourly draw.</p>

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

      <form onSubmit={onSubmit}>
        <div className="field">
          <input
            required
            aria-label="Public wallet address"
            aria-describedby="address-help form-status"
            placeholder="Paste your wallet address"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            disabled={pending}
            value={address}
            onChange={(event) => {
              setAddress(event.target.value);
              setMessage(null);
            }}
          />
          <button disabled={pending}>
            {pending ? "Entering…" : launching ? "Enter early" : "Enter draw"}
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 12h16m-7-7 7 7-7 7"/>
            </svg>
          </button>
        </div>
        <p role="status" id="form-status" className={message?.kind}>{message?.text}</p>
        <div id="address-help">
          <p>We accept only these networks:</p>
          <ul className="networks">
            <li>BNB Chain <span>0x…</span></li>
            <li>TRON <span>T…</span></li>
            <li>Solana</li>
          </ul>
        </div>
      </form>

      <dl className={launching ? "stats early" : "stats"}>
        {!launching && <div><dt>Next draw</dt><dd role="timer">{countdown}</dd></div>}
        <div><dt>Entries</dt><dd>{count}</dd></div>
        <div><dt>Odds per entry</dt><dd>{state.eligibleCount ? `1 in ${state.eligibleCount}` : "—"}</dd></div>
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
              <li key={entry.id}><span>{chainLabel(entry.chain)}</span><code>{entry.address}</code></li>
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
