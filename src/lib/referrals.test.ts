import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { referralCode } from "./referrals.ts";
import { REGISTER_SQL } from "./registration.ts";

test("only UUID invite codes are passed to the database", () => {
  for (const input of [null, 1, "", {}, "fake", "00' OR 1=1"]) assert.equal(referralCode(input), null);
});

test("backfill, direct referrals and duplicates preserve accurate totals", async () => {
  const db = new PGlite();
  const migrate = async (file: string) => db.exec(await readFile(
    new URL("../../migrations/" + file, import.meta.url), "utf8"));
  try {
    await migrate("001_init.sql");
    await migrate("002_entry_contact.sql");
    await db.exec(`insert into entries(address, address_normalized, chain, is_sample)
      values ('a','a','solana',false),('b','b','tron',false),('c','c','bnb',true)`);
    await migrate("003_referrals.sql");
    await migrate("004_google_sessions.sql");
    await migrate("005_email_accounts.sql");
    const codes = (await db.query<{referral_code: string}>(
      "select referral_code from entries order by id")).rows.map(r => r.referral_code);
    assert.equal(new Set(codes).size, 3);
    const add = async (address: string, ref: string | null) =>
      (await db.query<{referral_code: string}>(REGISTER_SQL,
        [address, address, "tron", "Test", "test@example.org", null, ref, null])).rows[0]?.referral_code;
    const child = await add("d", codes[0]);
    assert.ok(child && referralCode(child) === child);
    assert.equal(await add("d", codes[1]), undefined);
    assert.equal(await add("a", codes[0]), undefined);
    await add("e", child);
    await add("f", codes[0]);
    await add("g", codes[2]);
    await add("h", "00000000-0000-0000-0000-000000000000");
    await add("i", null);
    assert.deepEqual((await db.query("select address, referral_count from referral_totals where referral_count > 0 order by address")).rows,
      [{ address: "a", referral_count: 2 }, { address: "d", referral_count: 1 }]);
    assert.equal((await db.query("select id from entries where referred_by is not null")).rows.length, 3);
  } finally {
    await db.close();
  }
});
