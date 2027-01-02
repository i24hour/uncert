import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { accountKey, isEmail } from "./account.ts";
import { ATTEMPT_SQL, COUNT_SQL, hashCode, MAX_ATTEMPTS, newCode, SPEND_SQL } from "./email-login.ts";
import { checkPassword, hashPassword } from "./password.ts";
import { ACCOUNT_ENTRIES_SQL, REGISTER_SQL } from "./registration.ts";

async function database() {
  const db = new PGlite();
  const folder = new URL("../../migrations/", import.meta.url);
  for (const file of (await readdir(folder)).sort()) await db.exec(await readFile(new URL(file, folder), "utf8"));
  return db;
}

test("aliases of one mailbox share an account key", () => {
  for (const email of ["Ana.B@gmail.com", "anab+1@gmail.com", "a.n.a.b@googlemail.com"]) {
    assert.equal(accountKey(email), "anab@gmail.com");
  }
  assert.equal(accountKey("first.last+x@example.org"), "first.last@example.org");
  assert.notEqual(accountKey("a.b@example.org"), accountKey("ab@example.org"));
});

test("only plain email addresses are accepted", () => {
  assert.ok(isEmail("a.b+c@mail.example.org"));
  for (const email of ["", "a@b", "a b@example.org", "x<a@example.org>", "a,b@example.org", "a@example.org,b@example.org"]) {
    assert.ok(!isEmail(email), email);
  }
});

test("passwords are salted and checked", async () => {
  const [one, two] = await Promise.all([hashPassword("correct horse"), hashPassword("correct horse")]);
  assert.notEqual(one, two);
  assert.ok(await checkPassword("correct horse", one));
  assert.ok(!(await checkPassword("wrong horse", one)));
  assert.ok(!(await checkPassword("correct horse", null)));
});

test("a code allows a few tries in the right browser, then works once", async () => {
  const db = await database();
  try {
    assert.match(newCode(), /^\d{6}$/);
    const add = (token: string, age = "10 minutes") => db.query(
      "insert into email_codes (token_hash, email, code_hash, expires_at) values ($1, 'a@example.org', $2, now() + $3::interval)",
      [token, hashCode("123456", token), age]);
    const attempt = async (token: string, email = "a@example.org") => (await db.query(ATTEMPT_SQL, [token, email])).rows.length;
    await add("t");
    await add("old", "-1 minute");
    assert.equal(await attempt("other"), 0);
    assert.equal(await attempt("old"), 0);
    assert.equal(await attempt("t", "b@example.org"), 0);
    for (let i = 0; i < MAX_ATTEMPTS; i += 1) assert.equal(await attempt("t"), 1);
    assert.equal(await attempt("t"), 0);
    const spend = async (code: string) => (await db.query(SPEND_SQL, ["t", hashCode(code, "t")])).rows.length;
    assert.equal(await spend("000000"), 0);
    assert.equal(await spend("123456"), 1);
    assert.equal(await spend("123456"), 0);
  } finally {
    await db.close();
  }
});

test("rate limits count within a window and then start again", async () => {
  const db = await database();
  try {
    const hit = async () => (await db.query<{ count: number }>(COUNT_SQL, ["k", 60])).rows[0].count;
    assert.deepEqual([await hit(), await hit()], [1, 2]);
    await db.query("update rate_limits set resets_at = now() - interval '1 second'");
    assert.deepEqual([await hit(), await hit()], [1, 2]);
  } finally {
    await db.close();
  }
});

test("each account can enter one wallet, and older entries are left alone", async () => {
  const db = await database();
  try {
    const add = (address: string, email: string, key: string | null) =>
      db.query(REGISTER_SQL, [address, address, "tron", "Test", email, null, null, key]);
    const owned = async (email: string) =>
      (await db.query<{ address: string }>(ACCOUNT_ENTRIES_SQL, [accountKey(email), email])).rows.map(r => r.address);
    await add("old1", "Old@example.org", null);
    await add("old2", "old@example.org", null);
    assert.deepEqual(await owned("old@example.org"), ["old2", "old1"]);
    await add("new", "ana.b@gmail.com", accountKey("ana.b@gmail.com"));
    await assert.rejects(add("second", "anab+2@gmail.com", accountKey("anab+2@gmail.com")), { constraint: "entries_account_key" });
    assert.deepEqual(await owned("anab@gmail.com"), ["new"]);
  } finally {
    await db.close();
  }
});
