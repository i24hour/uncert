import { currentUser, loginEnabled } from "@/lib/session";
import { pageMetadata, siteUrl } from "@/lib/seo";
import { DrawApp } from "@/components/draw-app";
import { getDrawState, getEntriesByEmail } from "@/lib/draw";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata(
  "/",
  "Uncertainty | Free Hourly Wallet Address Draw",
  "Enter once with a public BNB Smart Chain, TRON, Solana or Ethereum address. See hourly winners and recorded $1 awards. No money is sent.",
);

const website = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Uncertainty",
  url: siteUrl + "/",
  inLanguage: "en",
};

export default async function Home() {
  const [state, user] = await Promise.all([getDrawState(), currentUser()]);
  const entries = user ? await getEntriesByEmail(user.email) : [];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(website) }} />
      <DrawApp initialState={state} signedIn={Boolean(user)} myEntryId={entries[0]?.id ?? null} loginEnabled={loginEnabled} />
    </>
  );
}
