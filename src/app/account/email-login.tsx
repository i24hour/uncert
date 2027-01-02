"use client";

import { type FormEvent, useState } from "react";

type Mode = "login" | "signup" | "reset";

const text = {
  login: { title: "Log in", button: "Log in" },
  signup: { title: "Create your account", button: "Send code" },
  reset: { title: "Reset your password", button: "Send code" },
};

async function post(body: Record<string, string>): Promise<string | null> {
  try {
    const response = await fetch("/api/auth/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) return null;
    return ((await response.json().catch(() => null)) as { error?: string } | null)?.error ?? "Something went wrong. Try again.";
  } catch {
    return "Could not connect. Check your internet and try again.";
  }
}

export function EmailLogin() {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  function show(next: Mode) {
    setMode(next);
    setCodeSent(false);
    setPassword("");
    setError(null);
    setStatus("");
  }

  async function run(body: Record<string, string>, done: () => void) {
    setPending(true);
    setError(null);
    setStatus("");
    const problem = await post(body);
    setPending(false);
    if (problem) setError(problem);
    else done();
  }

  const sendCode = (message: string) => run({ action: "send", email }, () => {
    setCodeSent(true);
    setStatus(message);
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const signedIn = () => window.location.reload();
    if (mode === "login") void run({ action: "login", email, password }, signedIn);
    else if (!codeSent) void sendCode("");
    else {
      const code = String(new FormData(event.currentTarget).get("code") ?? "");
      void run({ action: "verify", email, password, code }, signedIn);
    }
  }

  return (
    <form className="email-login" onSubmit={onSubmit} method="post">
      <h2>{codeSent ? "Check your email" : text[mode].title}</h2>
      {codeSent ? (
        <>
          <p>We sent a 6-digit code to <b>{email}</b>. It works for 10 minutes. Look in spam if you can’t see it.</p>
          <label>Code
            <input key="code" name="code" required autoFocus inputMode="numeric" autoComplete="one-time-code"
              pattern="[0-9]{6}" maxLength={6} title="The 6 digits from the email" disabled={pending} />
          </label>
        </>
      ) : (
        <>
          <label>Email
            <input name="email" type="email" required autoComplete="username" maxLength={254}
              value={email} onChange={e => setEmail(e.target.value)} disabled={pending} />
          </label>
          <label>{mode === "reset" ? "New password" : "Password"}
            <input name="password" type="password" required maxLength={128}
              minLength={mode === "login" ? undefined : 8}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password} onChange={e => setPassword(e.target.value)} disabled={pending} />
            {mode !== "login" && <small>At least 8 characters</small>}
          </label>
        </>
      )}
      <p role="alert" className="error">{error}</p>
      <button type="submit" disabled={pending}>
        {pending ? "Please wait…" : codeSent ? "Confirm" : text[mode].button}
      </button>
      <p role="status" className="ok">{status}</p>
      <div className="email-links">
        {codeSent && <>
          <button type="button" disabled={pending} onClick={() => void sendCode("We sent a new code.")}>Send a new code</button>
          <button type="button" disabled={pending} onClick={() => show(mode)}>Change email</button>
        </>}
        {!codeSent && mode === "login" && <>
          <button type="button" onClick={() => show("signup")}>Create an account</button>
          <button type="button" onClick={() => show("reset")}>Forgot password?</button>
        </>}
        {!codeSent && mode !== "login" && <button type="button" onClick={() => show("login")}>Log in instead</button>}
      </div>
    </form>
  );
}
