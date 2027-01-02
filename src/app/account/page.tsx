import { EntryForm } from "@/components/entry-form";
import Link from "next/link";
import { getEntriesByEmail } from "@/lib/draw";
import { clientId, currentUser } from "@/lib/session";
import { GoogleLogin, Logout } from "./actions";

export const metadata = { title: "Account | Uncertainty", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Account() {
  const user = await currentUser();
  if (!user) return (
    <main id="main" className="account">
      <h1>Sign <em>in.</em></h1>
      {clientId ? <>
        <p>Use the Gmail or Google Workspace account you entered with to find your profiles.</p>
        <GoogleLogin clientId={clientId} />
      </> : <p>Google sign-in is currently unavailable.</p>}
      <Link className="help" href="/">Continue as guest</Link>
    </main>
  );
  const entries = await getEntriesByEmail(user.email);
  return (
    <main id="main" className="account">
      <h1 dir="auto">{user.name.trim() || user.email.split("@")[0]}</h1>
      <p>{user.email}</p>
      <h2>Profiles registered with this email</h2>
      {entries.map(entry => (
        <Link className="account-entry" key={entry.id} href={`/profiles/${entry.id}`}>
          <strong>Player #{entry.id} →</strong>
          <span>{entry.address}</span>
        </Link>
      ))}
      {!entries.length && (
        <details className="first-wallet">
          <summary>Register your first wallet</summary>
          <EntryForm user={user} />
        </details>
      )}
      <Logout />
    </main>
  );
}
