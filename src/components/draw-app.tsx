"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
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
    const tick = window.setInterval(() => setNow(Date.now()), 250);
    const refresh = window.setInterval(() => {
      void loadState();
    }, 20000);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(refresh);
    };
  }, [loadState]);

  const remaining = Math.max(0, new Date(state.nextDrawAt).getTime() - now);
  const hourMs = 60 * 60 * 1000;
  const progress = 1 - remaining / hourMs;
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
        text: "Address entered. It stays in the pool for every future hour.",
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

  return (
    <main id="main">
      <section className="hero">
        <div>
          <p className="kicker">The hourly draw</p>
          <h1>Uncertainty</h1>
          <p className="lede">
            Submit a public address. When the hour turns, one address in the pool is
            selected. The $1 award is recorded on this site.
          </p>
          <p className="award">
            <strong>$1</strong>
            <span>recorded for the hour&apos;s winner</span>
          </p>
        </div>
        <div className="clock-card" aria-labelledby="countdown-label">
          <HourRing progress={progress} />
          <p className="clock-time" aria-hidden="true">
            {countdown}
          </p>
          <p className="clock-caption" id="countdown-label">
            until the next selection
          </p>
          <p className="fineprint">
            Next hour closes {formatHour(state.nextDrawAt, "UTC")}. Draws follow the UTC
            clock hour.
          </p>
          <p className="sr-only" aria-live="polite">
            {liveCountdown(remaining)}
          </p>
        </div>
      </section>

      <div className="stack">
        <section className="panel" aria-labelledby="enter-heading">
          <h2 id="enter-heading">Enter a public address</h2>
          <p className="muted">
            Bitcoin, Ethereum, or Solana. Never a wallet connection, signature, private
            key, or seed phrase.
          </p>
          <form onSubmit={onSubmit}>
            <label htmlFor="address">Public address</label>
            <div className="field-row">
              <input
                id="address"
                name="address"
                type="text"
                autoComplete="off"
                spellCheck={false}
                inputMode="text"
                placeholder="bc1…  0x…  or a Solana address"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                aria-describedby="address-help form-status"
              />
              <button type="submit" disabled={pending}>
                {pending ? "Entering…" : "Enter the pool"}
              </button>
            </div>
            <p id="address-help" className="fineprint">
              One entry per address. Sample addresses already in the pool are labeled.
            </p>
            <p
              id="form-status"
              className={`status ${message?.kind ?? ""}`}
              role="status"
              aria-live="polite"
            >
              {message?.text ?? ""}
            </p>
          </form>
        </section>

        <div className="grid-2">
          <section className="panel" aria-labelledby="winner-heading">
            <h2 id="winner-heading">Latest winner</h2>
            {state.latestWinner ? (
              <div className="winner-block">
                <p className="winner-address">{state.latestWinner.truncated}</p>
                <p className="muted">
                  {chainLabel(state.latestWinner.chain)} ·{" "}
                  {formatHour(state.latestWinner.hourStart, "UTC")}
                </p>
                <p className="meta">
                  <span className="pill">$1 recorded</span>
                  {state.latestWinner.isSample ? (
                    <span className="pill sample">Sample</span>
                  ) : null}
                </p>
                <p className="fineprint">Full address: {state.latestWinner.address}</p>
              </div>
            ) : (
              <p className="empty">No hour has produced a winner yet.</p>
            )}
          </section>

          <section className="panel" aria-labelledby="pool-heading">
            <h2 id="pool-heading">Current pool</h2>
            <p className="muted">
              {state.pool.length === 0
                ? "The pool is empty."
                : `${state.pool.length} address${state.pool.length === 1 ? "" : "es"} waiting.`}
            </p>
            {state.pool.length === 0 ? (
              <p className="empty">
                If nobody enters before the hour turns, that hour is skipped.
              </p>
            ) : (
              <ul className="list">
                {state.pool.map((entry) => (
                  <li key={entry.id}>
                    <span className="pool-address" title={entry.address}>
                      {entry.truncated}
                    </span>
                    <span className="meta">
                      <span className="pill">{chainLabel(entry.chain)}</span>
                      {entry.isSample ? <span className="pill sample">Sample</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="panel" aria-labelledby="history-heading">
          <h2 id="history-heading">Past hourly winners</h2>
          {state.history.length === 0 ? (
            <p className="empty">No winners have been recorded yet.</p>
          ) : (
            <ul className="list">
              {state.history.map((winner) => (
                <li key={winner.hourStart}>
                  <span>
                    <span className="history-address" title={winner.address}>
                      {winner.truncated}
                    </span>
                    <span className="muted">
                      {" "}
                      · {formatHour(winner.hourStart, "UTC")}
                    </span>
                  </span>
                  <span className="meta">
                    <span className="pill">{chainLabel(winner.chain)}</span>
                    <span className="pill">$1 recorded</span>
                    {winner.isSample ? <span className="pill sample">Sample</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}

function HourRing({ progress }: { progress: number }) {
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(1, Math.max(0, progress));
  return (
    <svg className="clock-ring" viewBox="0 0 120 120" aria-hidden="true" overflow="hidden">
      <circle className="clock-ring-track" cx="60" cy="60" r={radius} />
      <circle
        className="clock-ring-progress"
        cx="60"
        cy="60"
        r={radius}
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - clamped)}
      />
    </svg>
  );
}

function formatCountdown(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function liveCountdown(ms: number): string {
  const minutes = Math.max(0, Math.ceil(ms / 60000));
  if (minutes <= 1) return "Less than a minute until the next selection.";
  return `${minutes} minutes until the next selection.`;
}
