import { getDrawState } from "@/lib/draw";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const state = await getDrawState();
    return Response.json(state, {
      headers: { "cache-control": "no-store" },
    });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Could not load the draw." }, { status: 500 });
  }
}
