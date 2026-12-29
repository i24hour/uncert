import { DrawApp } from "@/components/draw-app";
import { getDrawState } from "@/lib/draw";

export const dynamic = "force-dynamic";

export default async function Home() {
  const state = await getDrawState();
  return <DrawApp initialState={state} />;
}
