import { accountKey } from "./account";
import { ACCOUNT_ENTRIES_SQL, REGISTER_SQL } from "./registration";
import type { Contact } from "./contact";
import { pickWinner } from "./winner";
import { truncateAddress } from "./address";
import { sql } from "./db";
import { ACTIVE_CHAINS_SQL, ELIGIBLE_ENTRIES_SQL } from "./eligible";
import { addHours, FIRST_DRAW, FIRST_DRAW_MS, iso, roundStart } from "./hours";
import type { Chain, DrawState, PoolEntry, Winner } from "./types";

type EntryRow = {
  id: number;
  address: string;
  chain: Chain | "evm";
  is_sample: boolean;
  submitted_at: Date | string;
};

type PoolRow = EntryRow & { referral_code: string; referral_count: number };

type DrawRow = {
  hour_start: Date | string;
  winner_address: string | null;
  winner_chain: Chain | "evm" | null;
  winner_is_sample: boolean;
  skipped: boolean;
  is_sample: boolean;
  drawn_at: Date | string;
};

export function getEntriesByEmail(email: string) {
  return sql<{ id: number; address: string }>(ACCOUNT_ENTRIES_SQL, [accountKey(email), email]);
}

export async function getPool(id: number | null = null): Promise<PoolEntry[]> {
  const poolRows = await sql<PoolRow>(
    `select e.id, e.address, e.chain, e.is_sample, e.submitted_at,
            r.referral_code, r.referral_count
     from entries e join referral_totals r on r.id = e.id
     where e.chain in ${ACTIVE_CHAINS_SQL} and ($1::int is null or e.id = $1)
     order by e.submitted_at desc, e.id desc`,
    [id],
  );
  return poolRows.map(toPoolEntry);
}

export async function getProfile(id: number) {
  await settleCompletedHours();
  const [entry] = await getPool(id);
  if (!entry) return null;
  const [stats] = await sql<{ wins: number; last_win: string | Date | null }>(
    `select count(*)::int as wins, max(drawn_at) as last_win from draws
     where winner_entry_id = $1 and drawn_at >= $2
       and not skipped and not is_sample and not winner_is_sample`,
    [id, FIRST_DRAW],
  );
  return { entry, wins: stats.wins, lastWin: stats.last_win && asIso(stats.last_win) };
}

export async function getDrawState(): Promise<DrawState> {
  const now = new Date();
  await settleCompletedHours(now);
  const currentHourStart = roundStart(now);
  const nextDrawAt = addHours(currentHourStart, 1);

  const pool = await getPool();
  const eligible = await sql<{ count: number }>(
    `select count(*)::int as count from (${ELIGIBLE_ENTRIES_SQL}) eligible`,
    [iso(currentHourStart)],
  );
  const winnerRows = await sql<DrawRow>(
    `select hour_start, winner_address, winner_chain, winner_is_sample, skipped, is_sample, drawn_at
     from draws
     where drawn_at >= $1 and skipped = false and is_sample = false and winner_is_sample = false and winner_address is not null
     order by hour_start desc
     limit 24`,
    [FIRST_DRAW],
  );
  const skipped = await sql<{ count: string | number }>(
    `select count(*)::int as count from draws where drawn_at >= $1 and skipped = true`,
    [FIRST_DRAW],
  );

  const history = winnerRows.map(toWinner);
  return {
    now: iso(now),
    currentHourStart: iso(currentHourStart),
    nextDrawAt: iso(nextDrawAt),
    pool,
    eligibleCount: Number(eligible[0]?.count ?? 0),
    latestWinner: history[0] ?? null,
    history,
    skippedHours: Number(skipped[0]?.count ?? 0),
  };
}

export async function addEntry(
  address: string, chain: Chain, normalized: string, contact: Contact, ref: string | null,
  accountEmail: string | null,
): Promise<string> {
  await settleCompletedHours();
  if (accountEmail && (await getEntriesByEmail(accountEmail)).length) throw new AccountLimitError();
  const inserted = await sql<{ referral_code: string }>(REGISTER_SQL, [
    address, normalized, chain, contact.name, contact.email, contact.phone, ref,
    accountEmail && accountKey(accountEmail),
  ]).catch((error: unknown) => {
    // Two requests at once from one account: the unique index lets only one through.
    if ((error as { constraint?: string }).constraint === "entries_account_key") throw new AccountLimitError();
    throw error;
  });
  if (!inserted.length) throw new DuplicateAddressError();
  return inserted[0].referral_code;
}

export class DuplicateAddressError extends Error {
  constructor() {
    super("That address is already in the pool.");
    this.name = "DuplicateAddressError";
  }
}

export class AccountLimitError extends Error {
  constructor() {
    super("Your account already has a wallet in the draw. Each account can enter one.");
    this.name = "AccountLimitError";
  }
}

async function settleCompletedHours(now = new Date()): Promise<void> {
  if (now.getTime() < FIRST_DRAW_MS) return;
  const currentHour = roundStart(now);
  const last = await sql<{ hour_start: Date | string }>(
    `select hour_start from draws where drawn_at >= $1 order by hour_start desc limit 1`,
    [FIRST_DRAW],
  );

  let nextHour: Date;
  if (last[0]) {
    nextHour = addHours(roundStart(new Date(last[0].hour_start)), 1);
  } else {
    const firstEntry = await sql<{ submitted_at: Date | string }>(
      `select submitted_at from entries where is_sample = false and chain in ${ACTIVE_CHAINS_SQL} order by submitted_at asc limit 1`,
    );
    if (!firstEntry[0]) return;
    nextHour = roundStart(new Date(firstEntry[0].submitted_at));
  }

  while (nextHour.getTime() < currentHour.getTime()) {
    await settleHour(nextHour);
    nextHour = addHours(nextHour, 1);
  }
}

async function settleHour(hourStart: Date): Promise<void> {
  const hourEnd = addHours(hourStart, 1);
  const eligible = await sql<EntryRow>(ELIGIBLE_ENTRIES_SQL, [hourStart.toISOString()]);

  const winner = pickWinner(eligible);
  if (winner === null) {
    await sql(
      `insert into draws (hour_start, skipped, drawn_at)
       values ($1, true, $2)
       on conflict (hour_start) do nothing`,
      [hourStart.toISOString(), hourEnd.toISOString()],
    );
    return;
  }

  await sql(
    `insert into draws (
       hour_start, winner_entry_id, winner_address, winner_chain, winner_is_sample, skipped, is_sample, drawn_at
     ) values ($1, $2, $3, $4, $5, false, false, $6)
     on conflict (hour_start) do nothing`,
    [
      hourStart.toISOString(),
      winner.id,
      winner.address,
      winner.chain === "evm" ? "ethereum" : winner.chain,
      winner.is_sample,
      hourEnd.toISOString(),
    ],
  );
}

function toPoolEntry(row: PoolRow): PoolEntry {
  return {
    id: Number(row.id),
    referralCode: row.referral_code,
    referralCount: row.referral_count,
    address: row.address,
    truncated: truncateAddress(row.address),
    chain: row.chain === "evm" ? "ethereum" : row.chain,
    isSample: Boolean(row.is_sample),
    submittedAt: asIso(row.submitted_at),
  };
}

function toWinner(row: DrawRow): Winner {
  const address = row.winner_address ?? "";
  return {
    hourStart: asIso(row.hour_start),
    address,
    truncated: truncateAddress(address),
    chain: row.winner_chain === "evm" ? "ethereum" : row.winner_chain ?? "ethereum",
    isSample: Boolean(row.winner_is_sample || row.is_sample),
    drawnAt: asIso(row.drawn_at),
  };
}

function asIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}
