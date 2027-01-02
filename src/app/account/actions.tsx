"use client";

import Script from "next/script";
import { useRef, useState } from "react";

declare global {
  interface Window {
    google?: { accounts: { id: {
      initialize(options: { client_id: string; nonce: string; callback: (response: { credential: string }) => void }): void;
      renderButton(target: HTMLElement, options: { theme: string; size: string }): void;
    } } };
  }
}

async function auth(body: Record<string, string>) {
  const response = await fetch("/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("Authentication failed");
  return response;
}

export function GoogleLogin({ clientId }: { clientId: string }) {
  const target = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  async function start() {
    try {
      const { nonce } = await (await auth({ action: "start" })).json();
      if (!target.current) return;
      const google = window.google?.accounts.id;
      if (!google) throw new Error();
      google.initialize({
        client_id: clientId, nonce,
        callback: ({ credential }) => {
          auth({ credential }).then(() => location.reload()).catch(() => setFailed(true));
        },
      });
      google.renderButton(target.current, { theme: "outline", size: "large" });
    } catch { setFailed(true); }
  }
  return <>
    <Script src="https://accounts.google.com/gsi/client" onReady={() => { void start(); }} onError={() => setFailed(true)} />
    <div ref={target} hidden={failed} />
    {failed && <p role="alert">Google sign-in failed. <a className="help" href="/account">Try again</a></p>}
  </>;
}

export function Logout() {
  const [failed, setFailed] = useState(false);
  return <>
    <button onClick={() => auth({ action: "logout" }).then(() => location.replace("/")).catch(() => setFailed(true))}>
      Sign out
    </button>
    {failed && <p role="alert">Couldn’t sign out. Please try again.</p>}
  </>;
}
