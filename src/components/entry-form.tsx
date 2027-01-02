"use client";

import { FormEvent, useState } from "react";
import { chainLabel } from "@/lib/labels";
import { referralCode } from "@/lib/referrals";
import type { Chain, DrawState } from "@/lib/types";

type Props = {
  signedIn?: boolean;
  googleEnabled?: boolean;
  onSaved?: (state: DrawState, code: string | null) => void;
};

const networks = ["bnb", "tron", "solana", "ethereum"] as const;
const draftKey = "uncert.wallet-draft";

export function EntryForm({ signedIn = false, googleEnabled = false, onSaved }: Props) {
  const needsGoogle = googleEnabled && !signedIn;
  const manualContact = !googleEnabled && !signedIn;
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(
    null,
  );
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const chain = fields.get("chain");
    const address = String(fields.get("wallet") ?? "").trim();
    if (!address || !networks.includes(chain as Chain)) {
      setMessage({ kind: "error", text: "Choose a network and enter your public wallet address." });
      return;
    }
    let ref = referralCode(new URLSearchParams(window.location.search).get("ref"));
    try { ref ??= referralCode(sessionStorage.getItem("uncert.invite")); } catch { /* Storage is optional. */ }
    setPending(true);
    setMessage(null);
    function continueWithGoogle() {
      try {
        sessionStorage.setItem(draftKey, JSON.stringify({ address, chain }));
        if (ref) sessionStorage.setItem("uncert.invite", ref);
      } catch { /* A browser without storage can re-enter the address after login. */ }
      window.location.assign("/account");
    }

    try {
      if (needsGoogle) {
        continueWithGoogle();
        return;
      }
      const response = await fetch("/api/entries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(fields), address, chain, ref }),
      });
      if (response.status === 401 && googleEnabled) {
        continueWithGoogle();
        return;
      }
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
      try {
        sessionStorage.removeItem("uncert.invite");
        sessionStorage.removeItem(draftKey);
      } catch { /* Storage is optional. */ }
      const url = new URL(window.location.href);
      if (url.searchParams.has("ref")) {
        url.searchParams.delete("ref");
        window.history.replaceState(null, "", url);
      }
      if (signedIn) {
        window.location.reload();
        return;
      }
      form.reset();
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
    <form className="entry-area" onSubmit={onSubmit} method="post" ref={form => {
      if (!form || !signedIn || form.dataset.draftRestored) return;
      form.dataset.draftRestored = "true";
      try {
        const draft = JSON.parse(sessionStorage.getItem(draftKey) ?? "null");
        if (typeof draft?.address !== "string" || !networks.includes(draft.chain)) return;
        const wallet = form.querySelector<HTMLInputElement>('input[name="wallet"]');
        const network = form.querySelector<HTMLInputElement>(`input[value="${draft.chain}"]`);
        if (wallet && network) {
          wallet.value = draft.address;
          network.checked = true;
        }
      } catch { /* A missing or invalid draft leaves the form empty. */ }
    }}>
      <fieldset className="networks" disabled={pending}>
        <legend>Choose your network</legend>
        {networks.map(network => (
          <label key={network}>
            <input type="radio" name="chain" value={network} required
              onChange={() => setMessage(null)}
            />
            {chainLabel(network)}
          </label>
        ))}
      </fieldset>
      <div className="wallet-row">
        <input name="wallet" required autoComplete="off" autoCapitalize="none"
          spellCheck={false} placeholder="Paste your public wallet address" maxLength={120}
          aria-label="Public wallet address"
          disabled={pending}
        />
        <button type="submit" disabled={pending}>
          {pending ? "Please wait…" : needsGoogle ? "Continue →" : "Submit address →"}
        </button>
      </div>
      {manualContact && (
        <div id="entry-contact">
          <fieldset disabled={pending}>
            <label>Name
              <input name="name" required autoComplete="name" maxLength={100} />
            </label>
            <label>Email
              <input name="email" type="email" required autoComplete="email" maxLength={254} />
            </label>
          </fieldset>
        </div>
      )}
      <p role="alert" className="error">{message?.kind === "error" && message.text}</p>
      <p role="status" className="ok">{message?.kind === "ok" && message.text}</p>
      <p id="address-help">{needsGoogle ? "Continue with Google to save your entry." : "Your wallet address and network will be public."}</p>
    </form>
  );
}
