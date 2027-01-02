import { cookies } from "next/headers";
import { sql } from "@/lib/db";
import { verifyGoogle } from "@/lib/google";
import {
  clientId, cookieOptions, fromThisSite, hashToken, loginEnabled, randomToken, sessionCookie, startSession,
} from "@/lib/session";

const nonceCookie = sessionCookie + "-nonce";

export async function POST(request: Request) {
  if (!loginEnabled) return new Response(null, { status: 503 });
  if (!fromThisSite(request)) return new Response(null, { status: 403 });
  const jar = await cookies();
  const body = await request.json().catch(() => null);
  if (body?.action === "start") {
    const nonce = randomToken();
    jar.set(nonceCookie, nonce, { ...cookieOptions, maxAge: 600 });
    return Response.json({ nonce }, { headers: { "Cache-Control": "no-store" } });
  }
  if (body?.action === "logout") {
    const previous = jar.get(sessionCookie)?.value;
    if (previous) await sql("delete from google_sessions where token_hash = $1", [hashToken(previous)]);
    jar.set(sessionCookie, "", { ...cookieOptions, maxAge: 0 });
    jar.set(nonceCookie, "", { ...cookieOptions, maxAge: 0 });
    return new Response(null, { status: 204 });
  }
  if (!clientId) return new Response(null, { status: 503 });
  const nonce = jar.get(nonceCookie)?.value;
  if (!nonce || typeof body?.credential !== "string" || body.credential.length > 8192) {
    return new Response(null, { status: 400 });
  }
  jar.set(nonceCookie, "", { ...cookieOptions, maxAge: 0 });
  const user = await verifyGoogle(body.credential, clientId, nonce).catch(() => null);
  if (!user) return new Response(null, { status: 401 });
  await startSession(user);
  return new Response(null, { status: 204 });
}
