import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { inspectAddress } from "./address.ts";

describe("inspectAddress", () => {
  it("accepts common public addresses", () => {
    const btc = inspectAddress("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa");
    assert.equal(btc.ok, true);
    if (btc.ok) assert.equal(btc.chain, "bitcoin");

    const bech = inspectAddress("bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq");
    assert.equal(bech.ok, true);

    const evm = inspectAddress("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045");
    assert.equal(evm.ok, true);
    if (evm.ok) assert.equal(evm.normalized, "0xd8da6bf26964af9d7eed9e03e53415d37aa96045");

    const sol = inspectAddress("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
    assert.equal(sol.ok, true);
    if (sol.ok) assert.equal(sol.chain, "solana");
  });

  it("rejects secrets and junk", () => {
    assert.equal(
      inspectAddress("abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about").ok,
      false,
    );
    assert.equal(
      inspectAddress("0x4c0883a69102937d6231471b5dbb6204fe5129617082792ae468d01a3f362318").ok,
      false,
    );
    assert.equal(inspectAddress("not-an-address").ok, false);
    assert.equal(inspectAddress("").ok, false);
  });
});
