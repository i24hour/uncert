"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FIRST_DRAW, FIRST_DRAW_MS, launchCountdown } from "@/lib/hours";
import { chainLabel, formatHour } from "@/lib/labels";
import type { Chain, DrawState } from "@/lib/types";

type DrawAppProps = {
  initialState: DrawState;
};

export function DrawApp({ initialState }: DrawAppProps) {
  const [state, setState] = useState(initialState);
  const [chain, setChain] = useState<Chain | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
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
    if (!chain || pending) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch("/api/entries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(fields), chain }),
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
        return;
      }
      if (payload.state) setState(payload.state);
      form.reset();
      dialog.current?.close();
      setMessage({
        kind: "ok",
        text: `${chainLabel(chain)} address entered. You’re in the draw.`,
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

      <div className="entry-area">
        <fieldset className="networks" disabled={pending}>
          <legend>Choose your network</legend>
          {(["bnb", "tron", "solana", "ethereum"] as const).map(network => (
            <label key={network}>
              <input type="radio" name="chain" value={network} required
                checked={chain === network}
                onChange={() => { setChain(network); setMessage(null); }}
              />
              {chainLabel(network)}
            </label>
          ))}
        </fieldset>
        <button type="button" className="entry-trigger" aria-haspopup="dialog"
          onClick={() => { setMessage(null); dialog.current?.showModal(); }}>
          <span>Paste your public wallet address</span>
          <strong>{launching ? "Enter early" : "Enter draw"} <span aria-hidden="true">→</span></strong>
        </button>
        <p role="status" className="ok">{message?.kind === "ok" && message.text}</p>
        <p id="address-help">Public addresses only · One entry per address across all networks</p>
      </div>

      <dialog ref={dialog} aria-labelledby="entry-title" onCancel={event => {
        if (pending) event.preventDefault();
      }}>
        <form onSubmit={onSubmit} method="post">
          <div className="dialog-head">
            <h2 id="entry-title">Enter the draw</h2>
            <button type="button" aria-label="Close" disabled={pending}
              onClick={() => dialog.current?.close()}>×</button>
          </div>
          <fieldset disabled={pending}>
            <label>Network
              <select required value={chain ?? ""} onChange={event => setChain(event.target.value as Chain)}>
                <option value="" disabled>Choose a network</option>
                {(["bnb", "tron", "solana", "ethereum"] as const).map(network => (
                  <option key={network} value={network}>{chainLabel(network)}</option>
                ))}
              </select>
            </label>
            <label>Public wallet address
              <input name="address" required autoComplete="off" autoCapitalize="none"
                spellCheck={false} placeholder="Paste your public address" maxLength={120} />
            </label>
            <label>Name
              <input name="name" required autoComplete="name" maxLength={100} />
            </label>
            <label>Email
              <input name="email" type="email" required autoComplete="email" maxLength={254} />
            </label>
            <label>Phone number (optional)
              <input name="phone" type="tel" autoComplete="tel" maxLength={30} />
            </label>
          </fieldset>
          <p className="privacy">Your wallet address and network are public. We store your name and contact details privately with your entry.</p>
          <p role="alert" className="error">{message?.kind === "error" && message.text}</p>
          <button type="submit" disabled={pending}>{pending ? "Saving…" : "Submit entry"}</button>
        </form>
      </dialog>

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
