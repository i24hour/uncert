import { randomInt } from "node:crypto";
import { truncateAddress } from "./address";
import { sql } from "./db";
import { addHours, iso, utcHourStart } from "./hours";
import type { Chain, DrawState, PoolEntry, Winner } from "./types";

type EntryRow = {
  id: number;
  address: string;
  chain: Chain;
  is_sample: boolean;
  submitted_at: Date | string;
};

type DrawRow = {
  hour_start: Date | string;
  winner_address: string | null;
  winner_chain: Chain | null;
  winner_is_sample: boolean;
  skipped: boolean;
  is_sample: boolean;
  drawn_at: Date | string;
};

const SAMPLE_ENTRIES: Array<{ address: string; chain: Chain }> = [
  { address: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa", chain: "bitcoin" },
  { address: "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq", chain: "bitcoin" },
  { address: "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045", chain: "evm" },
  { address: "0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe", chain: "evm" },
  { address: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", chain: "solana" },
  { address: "11111111111111111111111111111111", chain: "solana" },
];

let ready: Promise<void> | null = null;

export async function getDrawState(): Promise<DrawState> {
  await ensureReady();
  await settleCompletedHours();

  const now = new Date();
  const currentHourStart = utcHourStart(now);
  const nextDrawAt = addHours(currentHourStart, 1);

  const poolRows = await sql<EntryRow>(
    `select id, address, chain, is_sample, submitted_at
     from entries
     order by submitted_at desc, id desc`,
  );
  const winnerRows = await sql<DrawRow>(
    `select hour_start, winner_address, winner_chain, winner_is_sample, skipped, is_sample, drawn_at
     from draws
     where skipped = false and winner_address is not null
     order by hour_start desc
     limit 24`,
  );
  const skipped = await sql<{ count: string | number }>(
    `select count(*)::int as count from draws where skipped = true`,
  );

  const history = winnerRows.map(toWinner);
  return {
    now: iso(now),
    currentHourStart: iso(currentHourStart),
    nextDrawAt: iso(nextDrawAt),
    pool: poolRows.map(toPoolEntry),
    latestWinner: history[0] ?? null,
    history,
    skippedHours: Number(skipped[0]?.count ?? 0),
  };
}

export async function addEntry(address: string, chain: Chain, normalized: string): Promise<void> {
  await ensureReady();
  await settleCompletedHours();
  try {
    await sql(
      `insert into entries (address, address_normalized, chain, is_sample)
       values ($1, $2, $3, false)`,
      [address, normalized, chain],
    );
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new DuplicateAddressError();
    }
    throw error;
  }
}

export class DuplicateAddressError extends Error {
  constructor() {
    super("That address is already in the pool.");
    this.name = "DuplicateAddressError";
  }
}

async function ensureReady(): Promise<void> {
  ready ??= seedIfEmpty().catch((error: unknown) => {
    ready = null;
    throw error;
  });
  await ready;
}

async function seedIfEmpty(): Promise<void> {
  const existing = await sql<{ count: string | number }>(
    `select count(*)::int as count from entries`,
  );
  if (Number(existing[0]?.count ?? 0) > 0) return;

  const now = new Date();
  const currentHour = utcHourStart(now);
  const submittedAt = addHours(currentHour, -6);

  for (const sample of SAMPLE_ENTRIES) {
    await sql(
      `insert into entries (address, address_normalized, chain, is_sample, submitted_at)
       values ($1, $2, $3, true, $4)
       on conflict (address_normalized) do nothing`,
      [sample.address, normalizeSample(sample), sample.chain, submittedAt.toISOString()],
    );
  }

  const seeded = await sql<EntryRow>(
    `select id, address, chain, is_sample, submitted_at from entries where is_sample = true order by id`,
  );
  if (seeded.length === 0) return;

  for (let hoursAgo = 4; hoursAgo >= 1; hoursAgo -= 1) {
    const hourStart = addHours(currentHour, -hoursAgo);
    const winner = seeded[(4 - hoursAgo) % seeded.length];
    if (!winner) continue;
    await sql(
      `insert into draws (
         hour_start, winner_entry_id, winner_address, winner_chain, winner_is_sample, skipped, is_sample, drawn_at
       ) values ($1, $2, $3, $4, true, false, true, $5)
       on conflict (hour_start) do nothing`,
      [
        hourStart.toISOString(),
        winner.id,
        winner.address,
        winner.chain,
        addHours(hourStart, 1).toISOString(),
      ],
    );
  }
}

function normalizeSample(sample: { address: string; chain: Chain }): string {
  return sample.chain === "evm" || sample.address.toLowerCase().startsWith("bc1")
    ? sample.address.toLowerCase()
    : sample.address;
}

async function settleCompletedHours(): Promise<void> {
  const now = new Date();
  const currentHour = utcHourStart(now);
  const last = await sql<{ hour_start: Date | string }>(
    `select hour_start from draws order by hour_start desc limit 1`,
  );

  let nextHour: Date;
  if (last[0]) {
    nextHour = addHours(utcHourStart(new Date(last[0].hour_start)), 1);
  } else {
    const firstEntry = await sql<{ submitted_at: Date | string }>(
      `select submitted_at from entries order by submitted_at asc limit 1`,
    );
    if (!firstEntry[0]) return;
    nextHour = utcHourStart(new Date(firstEntry[0].submitted_at));
  }

  while (nextHour.getTime() < currentHour.getTime()) {
    await settleHour(nextHour);
    nextHour = addHours(nextHour, 1);
  }
}

async function settleHour(hourStart: Date): Promise<void> {
  const hourEnd = addHours(hourStart, 1);
  const eligible = await sql<EntryRow>(
    `select id, address, chain, is_sample, submitted_at
     from entries
     where submitted_at < $1
     order by id`,
    [hourEnd.toISOString()],
  );

  if (eligible.length === 0) {
    await sql(
      `insert into draws (hour_start, skipped, drawn_at)
       values ($1, true, $2)
       on conflict (hour_start) do nothing`,
      [hourStart.toISOString(), hourEnd.toISOString()],
    );
    return;
  }

  const winner = eligible[randomInt(eligible.length)];
  if (!winner) return;
  await sql(
    `insert into draws (
       hour_start, winner_entry_id, winner_address, winner_chain, winner_is_sample, skipped, is_sample, drawn_at
     ) values ($1, $2, $3, $4, $5, false, false, $6)
     on conflict (hour_start) do nothing`,
    [
      hourStart.toISOString(),
      winner.id,
      winner.address,
      winner.chain,
      winner.is_sample,
      hourEnd.toISOString(),
    ],
  );
}

function toPoolEntry(row: EntryRow): PoolEntry {
  return {
    id: Number(row.id),
    address: row.address,
    truncated: truncateAddress(row.address),
    chain: row.chain,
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
    chain: row.winner_chain ?? "evm",
    isSample: Boolean(row.winner_is_sample || row.is_sample),
    drawnAt: asIso(row.drawn_at),
  };
}

function asIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String(error.code) : "";
  const message = "message" in error ? String(error.message) : "";
  return code === "23505" || message.toLowerCase().includes("unique");
}
