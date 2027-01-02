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
        <p>Sign in to register a wallet or find profiles linked to your email.</p>
        <GoogleLogin clientId={clientId} />
      </> : <p>Google sign-in is currently unavailable.</p>}
      <Link className="help" href="/">Back to the draw</Link>
    </main>
  );
  const entries = await getEntriesByEmail(user.email);
  return (
    <main id="main" className="account">
      <h1 dir="auto">{user.name.trim() || user.email.split("@")[0]}</h1>
      <p>{user.email}</p>
      {entries.length > 0 && <h2>Profiles registered with this email</h2>}
      {entries.map(entry => (
        <Link className="account-entry" key={entry.id} href={`/profiles/${entry.id}`}>
          <strong>Player #{entry.id} →</strong>
          <span>{entry.address}</span>
        </Link>
      ))}
      {!entries.length && (
        <section className="first-wallet" aria-label="Register your wallet">
          <EntryForm signedIn googleEnabled />
        </section>
      )}
      <Logout />
    </main>
  );
}
