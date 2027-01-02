import { getPool } from "@/lib/draw";
import { Directory } from "./directory";

export const dynamic = "force-dynamic";

export default async function Profiles() {
  return (
    <>
      <h1>Player <em>profiles.</em></h1>
      <p>Find your profile by wallet address or player number.</p>
      <Directory entries={await getPool()} />
    </>
  );
}
