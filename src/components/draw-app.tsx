"use client";

import Link from "next/link";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FIRST_DRAW, FIRST_DRAW_MS, launchCountdown } from "@/lib/hours";
import { ReferralPanel } from "./referral-panel";
import { referralCode } from "@/lib/referrals";
import { chainLabel, formatHour } from "@/lib/labels";
import type { Chain, DrawState } from "@/lib/types";

type DrawAppProps = {
  initialState: DrawState;
  user: { name: string; email: string } | null;
};

export function DrawApp({ initialState, user }: DrawAppProps) {
  const [state, setState] = useState(initialState);
  const [chain, setChain] = useState<Chain | null>(null);
  const [registeredCode, setRegisteredCode] = useState<string | null>(null);
  const inviter = useRef<string | null>(null);
  useEffect(() => {
    const code = referralCode(new URLSearchParams(window.location.search).get("ref"));
    inviter.current = code;
    try {
      if (code) sessionStorage.setItem("uncert.invite", code);
      else inviter.current = referralCode(sessionStorage.getItem("uncert.invite"));
    } catch { /* The URL still works when storage is disabled. */ }
  }, []);

  const wallet = useRef<HTMLInputElement>(null);
  const [expanded, setExpanded] = useState(false);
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
        body: JSON.stringify({ ...Object.fromEntries(fields), address: fields.get("wallet"), chain, ref: inviter.current }),
      });
      const payload = (await response.json()) as {
        error?: string;
        state?: DrawState;
        referralCode?: string;
      };
      if (!response.ok) {
        setMessage({
          kind: "error",
          text: payload.error ?? "That address could not be entered.",
        });
        return;
      }
      if (payload.state) setState(payload.state);
      setRegisteredCode(payload.referralCode ?? null);
      inviter.current = null;
      try { sessionStorage.removeItem("uncert.invite"); } catch { /* Storage is optional. */ }
      const url = new URL(window.location.href);
      if (url.searchParams.has("ref")) {
        url.searchParams.delete("ref");
        window.history.replaceState(null, "", url);
      }
      form.reset();
      setExpanded(false);
      setChain(null);
      setMessage({
        kind: "ok",
        text: "Address saved.",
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

      <form className="entry-area" onSubmit={onSubmit} method="post">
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
        <div className="wallet-row">
          <input ref={wallet} name="wallet" required autoComplete="off" autoCapitalize="none"
            spellCheck={false} placeholder="Paste your public wallet address" maxLength={120}
            aria-label="Public wallet address" aria-controls="entry-contact"
            disabled={pending}
            onFocus={() => { setExpanded(true); setMessage(null); }}
          />
          <button type={expanded ? "submit" : "button"} disabled={pending}
            aria-controls="entry-contact" aria-expanded={expanded}
            onClick={event => {
              if (!expanded) {
                event.preventDefault();
                wallet.current?.focus();
              }
            }}>
            {pending ? "Saving…" : "Submit address"} <span aria-hidden="true">→</span>
          </button>
        </div>
        <div id="entry-contact" hidden={!expanded}>
          <fieldset disabled={!expanded || pending}>
            <label>Name
              <input name="name" defaultValue={user?.name} required autoComplete="name" maxLength={100} />
            </label>
            <label>Email
              <input name="email" defaultValue={user?.email} type="email" required autoComplete="email" maxLength={254} />
            </label>
            <label>Phone number (optional)
              <input name="phone" type="tel" autoComplete="tel" maxLength={30} />
            </label>
          </fieldset>
          <p className="privacy">Your wallet address and network are public. We store your name and contact details privately with your entry.</p>
          <p role="alert" className="error">{message?.kind === "error" && message.text}</p>
        </div>
        <p role="status" className="ok">{message?.kind === "ok" && message.text}</p>
        <p id="address-help">Public addresses only · One entry per address across all networks</p>
      </form>

      <ReferralPanel key={registeredCode} pool={state.pool} registeredCode={registeredCode} />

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
