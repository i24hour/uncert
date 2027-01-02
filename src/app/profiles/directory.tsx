"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/avatar";
import { chainLabel } from "@/lib/labels";
import type { PoolEntry } from "@/lib/types";

export function Directory({ entries, myEntryIds }: { entries: PoolEntry[]; myEntryIds: number[] }) {
  const [search, setSearch] = useState("");
  const query = search.trim();
  const matches = entries.filter(entry =>
    String(entry.id) === query.replace(/^#/, "") ||
    (entry.address.startsWith("0x")
      ? entry.address.toLowerCase().includes(query.toLowerCase())
      : entry.address.includes(query))
  );
  return (
    <>
      <input type="search" aria-label="Find a profile" placeholder="Wallet address or #number"
        value={search} onChange={e => setSearch(e.target.value)}
        autoComplete="off" autoCapitalize="none" spellCheck={false} />
      {!matches.length && <p role="status">{entries.length ? "No matching profiles." : "No registrations yet."}</p>}
      <ul>
        {matches.map(entry => (
          <li key={entry.id}>
            <Link href={`/profiles/${entry.id}`} prefetch={false}>
              <Avatar code={entry.referralCode} />
              <div>
                <strong>
                  Player #{entry.id}
                  {myEntryIds.includes(entry.id) && <span className="you-badge">You</span>}
                </strong>
                <span>{entry.truncated} · {chainLabel(entry.chain)}</span>
              </div>
              <span aria-hidden="true">→</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
