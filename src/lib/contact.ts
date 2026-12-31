export type Contact = { name: string; email: string; phone: string | null };

export function inspectContact(input: unknown): { contact: Contact } | { error: string } {
  const fields = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const name = typeof fields.name === "string" ? fields.name.trim() : "";
  const email = typeof fields.email === "string" ? fields.email.trim() : "";
  const phone = typeof fields.phone === "string" ? fields.phone.trim() : "";

  if (!name || name.length > 100 || /[\p{Cc}]/u.test(name)) {
    return { error: "Enter your name (up to 100 characters)." };
  }
  if (email.length > 254 || !/^[^\s@\p{Cc}]+@[^\s@.\p{Cc}]+(?:\.[^\s@.\p{Cc}]+)+$/u.test(email)) {
    return { error: "Enter a valid email address." };
  }
  const digits = phone.replace(/\D/g, "");
  if ((fields.phone != null && typeof fields.phone !== "string") ||
      (phone && (phone.length > 30 || !/^\+?[0-9 ().-]+$/.test(phone) ||
        digits.length < 7 || digits.length > 15))) {
    return { error: "Enter a phone number with 7 to 15 digits or leave it blank." };
  }
  return { contact: { name, email, phone: phone || null } };
}
