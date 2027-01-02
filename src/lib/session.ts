import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { sql } from "./db";

// Google Identity Services exposes this public identifier to the browser.
const productionClientId = "934376870482-cjg6g3mtodcg4gal44oo1gu14akt0l9f.apps.googleusercontent.com";
export const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ??
  (process.env.VERCEL_ENV === "production" ? productionClientId : undefined);
const secure = process.env.NODE_ENV === "production";
export const sessionCookie = secure ? "__Host-uncert" : "uncert";
export const cookieOptions = { secure, httpOnly: true, sameSite: "lax", path: "/" } as const;
export const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");

export const currentUser = cache(async () => {
  if (!clientId) return null;
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return null;
  const [user] = await sql<{ email: string; name: string }>(
    "select email, display_name as name from google_sessions where token_hash = $1 and expires_at > now()",
    [hashToken(token)],
  );
  return user ?? null;
});
