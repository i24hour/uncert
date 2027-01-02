"use client";

import { useState } from "react";

export function ProfileActions({ code }: { code: string }) {
  const [status, setStatus] = useState("");
  async function copy(path: string, label: string) {
    const url = new URL(path, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setStatus(label + " copied.");
    } catch {
      setStatus(url);
    }
  }

  return (
    <>
      <div className="profile-actions">
        <button onClick={() => copy("/?ref=" + code, "Referral link")}>Copy referral link</button>
        <button onClick={() => copy(window.location.pathname, "Profile link")}>Copy profile link</button>
      </div>
      <p role="status">{status}</p>
    </>
  );
}
