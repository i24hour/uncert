import assert from "node:assert/strict";
import test from "node:test";
import { pickWinner } from "./winner.ts";

test("empty hours skip selection", () => {
  assert.equal(pickWinner([], () => assert.fail("unexpected roll")), null);
});

test("a single eligible address is always picked", () => {
  const pool = ["only entry"];
  assert.equal(pickWinner(pool), pool[0]);
  assert.equal(pickWinner(pool), pool[0]);
});

test("each possible roll maps to exactly one address across networks", () => {
  const pool = Object.freeze(["bnb", "tron", "ethereum", "solana"]);
  const winners = pool.map((_, index) =>
    pickWinner(pool, (size) => {
      assert.equal(size, pool.length);
      return index;
    }),
  );
  assert.deepEqual(winners, pool);
});
