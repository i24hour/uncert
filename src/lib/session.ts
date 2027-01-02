import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { normalizeEmail } from "./account";
import { sql } from "./db";
import { emailEnabled } from "./mailer";

// Google Identity Services exposes this public identifier to the browser.
const productionClientId = "934376870482-cjg6g3mtodcg4gal44oo1gu14akt0l9f.apps.googleusercontent.com";
export const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ??
  (process.env.VERCEL_ENV === "production" ? productionClientId : undefined);
/** Whether any sign-in method is available. When one is, entering requires it. */
export const loginEnabled = Boolean(clientId) || emailEnabled;
const secure = process.env.NODE_ENV === "production";
export const sessionCookie = secure ? "__Host-uncert" : "uncert";
export const cookieOptions = { secure, httpOnly: true, sameSite: "lax", path: "/" } as const;
export const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");

export const randomToken = () => randomBytes(32).toString("hex");

/** Accepts only JSON sent by this site's own pages. */
export const fromThisSite = (request: Request) =>
  request.headers.get("origin") === new URL(request.url).origin &&
  request.headers.get("content-type") === "application/json";

/** Signs this browser in for seven days, replacing any session it had. */
export async function startSession(user: { email: string; name: string; sub: string | null }) {
  const jar = await cookies();
  const previous = jar.get(sessionCookie)?.value;
  const token = randomToken();
  await sql("delete from google_sessions where expires_at <= now() or token_hash = $1",
    [previous ? hashToken(previous) : null]);
  await sql(`insert into google_sessions (token_hash, google_sub, email, display_name, expires_at)
             values ($1, $2, $3, $4, now() + interval '7 days')`,
    [hashToken(token), user.sub, normalizeEmail(user.email), user.name]);
  jar.set(sessionCookie, token, { ...cookieOptions, maxAge: 604800 });
}

export const currentUser = cache(async () => {
  if (!loginEnabled) return null;
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return null;
  const [user] = await sql<{ email: string; name: string }>(
    "select email, display_name as name from google_sessions where token_hash = $1 and expires_at > now()",
    [hashToken(token)],
  );
  return user ?? null;
});
