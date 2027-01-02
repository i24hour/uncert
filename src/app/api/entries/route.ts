import { currentUser, loginEnabled } from "@/lib/session";
import { referralCode } from "@/lib/referrals";
import { inspectContact } from "@/lib/contact";
import { inspectAddress } from "@/lib/address";
import { AccountLimitError, addEntry, DuplicateAddressError, getDrawState } from "@/lib/draw";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send a public address as JSON." }, { status: 400 });
  }

  const address =
    body && typeof body === "object" && "address" in body && typeof body.address === "string"
      ? body.address
      : "";

  const chain = body && typeof body === "object" && "chain" in body ? body.chain : null;
  const checked = inspectAddress(address, chain);
  if (!checked.ok) {
    return Response.json({ error: checked.error }, { status: 400 });
  }

  if (process.env.VERCEL && !process.env.DATABASE_URL?.trim()) {
    return Response.json({ error: "Registration is temporarily unavailable." }, { status: 503 });
  }

  try {
    const user = await currentUser();
    if (loginEnabled && !user) {
      return Response.json({ error: "Sign in to register." }, { status: 401 });
    }
    const details = inspectContact(user
      ? { email: user.email, name: user.name.replace(/[\p{Cc}]/gu, "").trim() || user.email.split("@")[0].slice(0, 100) }
      : body);
    if ("error" in details) {
      return Response.json({ error: details.error }, { status: 400 });
    }
    const ref = body && typeof body === "object" && "ref" in body ? referralCode(body.ref) : null;
    const code = await addEntry(checked.address, checked.chain, checked.normalized, details.contact, ref, user?.email ?? null);
    const state = await getDrawState();
    return Response.json({ ok: true, chain: checked.chain, referralCode: code, state });
  } catch (error) {
    if (error instanceof DuplicateAddressError || error instanceof AccountLimitError) {
      return Response.json({ error: error.message }, { status: 409 });
    }
    console.error("Entry registration failed");
    return Response.json({ error: "Could not save that address." }, { status: 500 });
  }
}
