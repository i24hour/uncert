import { createHash, randomInt } from "node:crypto";

export const CODE_MINUTES = 10;
export const MAX_ATTEMPTS = 5;

export const newCode = () => String(randomInt(1_000_000)).padStart(6, "0");
// The browser's token is mixed in, so the stored hash cannot be reversed by trying every 6-digit code.
export const hashCode = (code: string, token: string) =>
  createHash("sha256").update(`${token}:${code}`).digest("hex");

/** Counts one use of $1 and returns the total in the current window of $2 seconds. */
export const COUNT_SQL = `
  insert into rate_limits (key, count, resets_at) values ($1, 1, now() + make_interval(secs => $2::int))
  on conflict (key) do update set
    count = case when rate_limits.resets_at <= now() then 1 else rate_limits.count + 1 end,
    resets_at = case when rate_limits.resets_at <= now() then excluded.resets_at else rate_limits.resets_at end
  returning count`;

/** Uses up one attempt on the code sent to this browser ($1) for this email ($2). No row: unknown, expired or spent. */
export const ATTEMPT_SQL = `
  update email_codes set attempts = attempts + 1
  where token_hash = $1 and email = $2 and expires_at > now() and attempts < ${MAX_ATTEMPTS}
  returning code_hash`;

/** Spends a correct code. Only one request can get the row back. */
export const SPEND_SQL = "delete from email_codes where token_hash = $1 and code_hash = $2 returning email";
