import { CODE_MINUTES } from "./email-login";

const key = process.env.RESEND_API_KEY?.trim();
const from = process.env.EMAIL_FROM?.trim();
const development = process.env.NODE_ENV === "development";

/** Email sign-in is offered only when codes can be delivered. In development the code is printed in the terminal. */
export const emailEnabled = Boolean(key && from) || development;

export async function sendCode(to: string, code: string): Promise<void> {
  if (!key || !from) {
    if (!development) throw new Error("Email is not configured");
    console.log(`[development] Sign-in code for ${to}: ${code}`);
    return;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from,
      to: [to],
      subject: `${code} is your Uncertainty code`,
      text: `Your Uncertainty code is ${code}\n\nEnter it on the page where you asked for it. It works for ${CODE_MINUTES} minutes.\n\nIf you did not ask for this, ignore this email. Never share the code with anyone.`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Email provider answered ${response.status}`);
}
