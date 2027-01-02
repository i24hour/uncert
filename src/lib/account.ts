/** The stored form of a sign-in email. */
export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/**
 * One key per mailbox, used to allow one wallet per account. "+tag" aliases reach the same mailbox, and Gmail also
 * ignores dots, so they must not count as separate accounts.
 */
export function accountKey(email: string): string {
  const normalized = normalizeEmail(email);
  const at = normalized.lastIndexOf("@");
  const domain = normalized.slice(at + 1);
  const local = normalized.slice(0, at);
  const base = local.split("+")[0] || local;
  return domain === "gmail.com" || domain === "googlemail.com"
    ? `${base.replaceAll(".", "")}@gmail.com`
    : `${base}@${domain}`;
}

/** Plain addresses only: forms such as "x<someone@example.com>" could be delivered to a different mailbox. */
export const isEmail = (email: string) =>
  email.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email);
