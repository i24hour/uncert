import { cookies } from "next/headers";
import { isEmail, normalizeEmail } from "@/lib/account";
import { sql } from "@/lib/db";
import { ATTEMPT_SQL, CODE_MINUTES, COUNT_SQL, hashCode, newCode, SPEND_SQL } from "@/lib/email-login";
import { emailEnabled, sendCode } from "@/lib/mailer";
import { checkPassword, hashPassword, PASSWORD_MAX, PASSWORD_MIN } from "@/lib/password";
import { cookieOptions, fromThisSite, hashToken, randomToken, sessionCookie, startSession } from "@/lib/session";

const codeCookie = sessionCookie + "-code";
const fail = (status: number, error: string) => Response.json({ error }, { status });
const tooMany = () => fail(429, "Too many tries. Wait a while and try again.");

/** Counts this use and says whether it is over the limit. Keys are hashed: they hold emails and IP addresses. */
async function overLimit(key: string, limit: number, seconds: number) {
  const [row] = await sql<{ count: number }>(COUNT_SQL, [hashToken(key), seconds]);
  return row.count > limit;
}

const startEmailSession = (email: string) => startSession({ email, name: email.split("@")[0].slice(0, 100), sub: null });

export async function POST(request: Request) {
  if (!emailEnabled) return fail(503, "Email sign-in is unavailable.");
  if (!fromThisSite(request)) return new Response(null, { status: 403 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const email = typeof body?.email === "string" ? normalizeEmail(body.email) : "";
  if (!isEmail(email)) return fail(400, "Enter a valid email address.");
  const ip = request.headers.get("x-real-ip") ?? "unknown";

  try {
    if (body?.action === "send") return await send(email, ip);
    const password = typeof body?.password === "string" ? body.password : "";
    if (body?.action === "verify") return await verify(email, String(body.code ?? "").trim(), password);
    if (body?.action === "login") return await login(email, password, ip);
    return fail(400, "Unknown request.");
  } catch (error) {
    console.error("Email sign-in failed:", error instanceof Error ? error.message : "unknown error");
    return fail(500, "Something went wrong. Try again in a moment.");
  }
}

// The answer is the same whether or not the email has an account.
async function send(email: string, ip: string) {
  if (await overLimit(`send-ip:${ip}`, 30, 3600) ||
      await overLimit(`send-minute:${email}`, 1, 30) ||
      await overLimit(`send-day:${email}`, 10, 86400)) return tooMany();
  await sql("delete from email_codes where expires_at <= now()");
  await sql("delete from rate_limits where resets_at <= now()");
  const token = randomToken();
  const code = newCode();
  await sql(
    "insert into email_codes (token_hash, email, code_hash, expires_at) values ($1, $2, $3, now() + make_interval(mins => $4::int))",
    [hashToken(token), email, hashCode(code, token), CODE_MINUTES],
  );
  try {
    await sendCode(email, code);
  } catch (error) {
    console.error("Code not sent:", error instanceof Error ? error.message : "unknown error");
    return fail(502, "The email could not be sent. Try again in a minute.");
  }
  (await cookies()).set(codeCookie, token, { ...cookieOptions, maxAge: CODE_MINUTES * 60 });
  return new Response(null, { status: 204 });
}

// The code proves the mailbox is theirs, so this both creates an account and resets a forgotten password.
async function verify(email: string, code: string, password: string) {
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    return fail(400, `Use a password of ${PASSWORD_MIN} to ${PASSWORD_MAX} characters.`);
  }
  const wrong = () => fail(400, "That code is wrong or has expired. Check it or ask for a new one.");
  const jar = await cookies();
  const token = jar.get(codeCookie)?.value;
  if (!token || !/^\d{6}$/.test(code)) return wrong();
  const [attempt] = await sql<{ code_hash: string }>(ATTEMPT_SQL, [hashToken(token), email]);
  const codeHash = hashCode(code, token);
  if (!attempt || attempt.code_hash !== codeHash) return wrong();
  const passwordHash = await hashPassword(password);
  if (!(await sql(SPEND_SQL, [hashToken(token), codeHash])).length) return wrong();
  await sql(
    `insert into email_accounts (email, password_hash) values ($1, $2)
     on conflict (email) do update set password_hash = excluded.password_hash, updated_at = now()`,
    [email, passwordHash],
  );
  // A new password signs out every other device.
  await sql("delete from google_sessions where email = $1", [email]);
  jar.set(codeCookie, "", { ...cookieOptions, maxAge: 0 });
  await startEmailSession(email);
  return new Response(null, { status: 204 });
}

async function login(email: string, password: string, ip: string) {
  if (await overLimit(`login-ip:${ip}`, 50, 900) || await overLimit(`login:${email}`, 10, 900)) return tooMany();
  const [account] = await sql<{ password_hash: string }>("select password_hash from email_accounts where email = $1", [email]);
  if (password.length > PASSWORD_MAX || !(await checkPassword(password, account?.password_hash ?? null))) {
    return fail(401, "Wrong email or password.");
  }
  await startEmailSession(email);
  return new Response(null, { status: 204 });
}
