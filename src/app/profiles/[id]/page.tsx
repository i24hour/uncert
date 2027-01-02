import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { getProfile } from "@/lib/draw";
import { chainLabel, formatHour } from "@/lib/labels";
import { ProfileActions } from "./profile-actions";

export const dynamic = "force-dynamic";

export default async function Profile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) notFound();
  const profile = await getProfile(Number(id));
  if (!profile) notFound();
  const { entry, wins, lastWin } = profile;
  const joined = new Date(entry.submittedAt).toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata",
  });
  return (
    <>
      <Link href="/profiles" className="back">← All profiles</Link>
      <article>
        <Avatar code={entry.referralCode} />
        <h1>Player <em>#{entry.id}</em></h1>
        <p>{chainLabel(entry.chain)} · Joined {joined}</p>
        <code>{entry.address}</code>
        <dl className="stats">
          <div><dt>Referrals</dt><dd>{entry.referralCount}</dd></div>
          <div><dt>Wins</dt><dd>{wins}</dd></div>
        </dl>
        {lastWin && <p>Last win · {formatHour(lastWin, "Asia/Kolkata")}</p>}
        <ProfileActions code={entry.referralCode} />
      </article>
      <Link href={`/?ref=${entry.referralCode}`} className="join">Join through this player →</Link>
    </>
  );
}
