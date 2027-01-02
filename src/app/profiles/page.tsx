import { currentUser } from "@/lib/session";
import { getEntriesByEmail, getPool } from "@/lib/draw";
import { Directory } from "./directory";

export const dynamic = "force-dynamic";

export default async function Profiles() {
  const [entries, user] = await Promise.all([getPool(), currentUser()]);
  const myEntries = user ? await getEntriesByEmail(user.email) : [];
  return (
    <>
      <h1>Player <em>profiles.</em></h1>
      <p>Find your profile by wallet address or player number.</p>
      <Directory entries={entries} myEntryIds={myEntries.map(entry => entry.id)} />
    </>
  );
}
