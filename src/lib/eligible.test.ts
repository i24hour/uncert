import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { ELIGIBLE_ENTRIES_SQL } from "./eligible.ts";

const START = Date.parse("2026-12-30T10:00:00Z");
const hour = (n: number) => new Date(START + n * 3_600_000).toISOString();

test("an address can win only once in any 24 hours", async () => {
  const db = new PGlite();
  try {
    await db.exec(await readFile(new URL("../../migrations/001_init.sql", import.meta.url), "utf8"));
    const add = (address: string, at: string, sample = false, chain = "evm") =>
      db.query(
        `insert into entries (address, address_normalized, chain, is_sample, submitted_at)
         values ($1, $1, $4, $2, $3)`,
        [address, sample, at, chain],
      );
    const eligible = async (n: number) =>
      (await db.query<{ address: string }>(ELIGIBLE_ENTRIES_SQL, [hour(n)])).rows.map((r) => r.address);

    await add("a", hour(-1));
    await add("b", hour(-1));
    await add("late", hour(1));
    await add("demo", hour(-1), true);
    await add("legacy-btc", hour(-1), false, "bitcoin");

    assert.deepEqual(await eligible(0), ["a", "b"]);

    await db.query("insert into draws (hour_start, winner_entry_id, winner_address) values ($1, 1, 'a')", [hour(0)]);
    assert.deepEqual(await eligible(1), ["b", "late"]);
    assert.deepEqual(await eligible(23), ["b", "late"]);
    assert.deepEqual(await eligible(24), ["a", "b", "late"]);

    // With every address resting, nobody is eligible and the hour is skipped.
    await db.query("insert into draws (hour_start, winner_entry_id, winner_address) values ($1, 2, 'b'), ($2, 3, 'late')", [hour(1), hour(2)]);
    assert.deepEqual(await eligible(3), []);
  } finally {
    await db.close();
  }
});
