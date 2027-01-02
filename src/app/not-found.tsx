import Link from "next/link";

export const metadata = { title: "Page not found | Uncertainty" };

export default function NotFound() {
  return (
    <main id="main" className="account">
      <h1>Bad <em>luck.</em></h1>
      <p>This page does not exist.</p>
      <Link className="button" href="/">Back to the draw</Link>
    </main>
  );
}
