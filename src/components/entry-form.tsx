"use client";

import { FormEvent, useRef, useState } from "react";
import { chainLabel } from "@/lib/labels";
import { referralCode } from "@/lib/referrals";
import type { Chain, DrawState } from "@/lib/types";

type Props = {
  user?: { email: string; name: string };
  onSaved?: (state: DrawState, code: string | null) => void;
};

export function EntryForm({ user, onSaved }: Props) {
  const [chain, setChain] = useState<Chain | null>(null);
  const wallet = useRef<HTMLInputElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(
    null,
  );
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!chain || pending) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    let ref = referralCode(new URLSearchParams(window.location.search).get("ref"));
    try { ref ??= referralCode(sessionStorage.getItem("uncert.invite")); } catch { /* Storage is optional. */ }
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch("/api/entries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(fields), address: fields.get("wallet"), chain, ref }),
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
      if (payload.state) onSaved?.(payload.state, payload.referralCode ?? null);
      try { sessionStorage.removeItem("uncert.invite"); } catch { /* Storage is optional. */ }
      const url = new URL(window.location.href);
      if (url.searchParams.has("ref")) {
        url.searchParams.delete("ref");
        window.history.replaceState(null, "", url);
      }
      if (user) {
        window.location.reload();
        return;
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

  return (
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
            <input name="email" readOnly={!!user} defaultValue={user?.email} type="email" required autoComplete="email" maxLength={254} />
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
  );
}
