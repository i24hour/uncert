import { EntryForm } from "@/components/entry-form";
import Link from "next/link";
import { getEntriesByEmail } from "@/lib/draw";
import { clientId, currentUser, loginEnabled } from "@/lib/session";
import { emailEnabled } from "@/lib/mailer";
import { GoogleLogin, Logout } from "./actions";
import { EmailLogin } from "./email-login";

export const metadata = { title: "Account | Uncertainty", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Account() {
  const user = await currentUser();
  if (!user) return (
    <main id="main" className="account">
      <h1>Sign <em>in.</em></h1>
      <p>{loginEnabled
        ? "Sign in to register a wallet or find profiles linked to your email."
        : "Sign-in is currently unavailable."}</p>
      {clientId && <GoogleLogin clientId={clientId} />}
      {clientId && emailEnabled && <p className="or">or use your email</p>}
      {emailEnabled && <EmailLogin />}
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
          <EntryForm signedIn loginEnabled />
        </section>
      )}
      <Logout />
    </main>
  );
}
