import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { sql } from "@/lib/db";
import { verifyGoogle } from "@/lib/google";
import { clientId, cookieOptions, hashToken, sessionCookie } from "@/lib/session";

const nonceCookie = sessionCookie + "-nonce";
const randomToken = () => randomBytes(32).toString("hex");

export async function POST(request: Request) {
  if (!clientId) return new Response(null, { status: 503 });
  if (request.headers.get("origin") !== new URL(request.url).origin ||
      request.headers.get("content-type") !== "application/json") {
    return new Response(null, { status: 403 });
  }
  const jar = await cookies();
  const body = await request.json().catch(() => null);
  if (body?.action === "start") {
    const nonce = randomToken();
    jar.set(nonceCookie, nonce, { ...cookieOptions, maxAge: 600 });
    return Response.json({ nonce }, { headers: { "Cache-Control": "no-store" } });
  }
  const previous = jar.get(sessionCookie)?.value;
  if (body?.action === "logout") {
    if (previous) await sql("delete from google_sessions where token_hash = $1", [hashToken(previous)]);
    jar.set(sessionCookie, "", { ...cookieOptions, maxAge: 0 });
    jar.set(nonceCookie, "", { ...cookieOptions, maxAge: 0 });
    return new Response(null, { status: 204 });
  }
  const nonce = jar.get(nonceCookie)?.value;
  if (!nonce || typeof body?.credential !== "string" || body.credential.length > 8192) {
    return new Response(null, { status: 400 });
  }
  jar.set(nonceCookie, "", { ...cookieOptions, maxAge: 0 });
  const user = await verifyGoogle(body.credential, clientId, nonce).catch(() => null);
  if (!user) return new Response(null, { status: 401 });
  const token = randomToken();
  await sql("delete from google_sessions where expires_at <= now() or token_hash = $1",
    [previous ? hashToken(previous) : null]);
  await sql(`insert into google_sessions (token_hash, google_sub, email, display_name, expires_at)
             values ($1, $2, $3, $4, now() + interval '7 days')`,
    [hashToken(token), user.sub, user.email, user.name]);
  jar.set(sessionCookie, token, { ...cookieOptions, maxAge: 604800 });
  return new Response(null, { status: 204 });
}
