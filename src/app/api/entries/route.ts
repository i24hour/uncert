import { inspectAddress } from "@/lib/address";
import { addEntry, DuplicateAddressError, getDrawState } from "@/lib/draw";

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

  try {
    await addEntry(checked.address, checked.chain, checked.normalized);
    const state = await getDrawState();
    return Response.json({ ok: true, chain: checked.chain, state });
  } catch (error) {
    if (error instanceof DuplicateAddressError) {
      return Response.json({ error: error.message }, { status: 409 });
    }
    console.error(error);
    return Response.json({ error: "Could not save that address." }, { status: 500 });
  }
}
