import assert from "node:assert/strict";
import test from "node:test";
import { inspectAddress } from "./address.ts";

const hex = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045";
const tron = "TJRabPrwbZy45sbavfcjinPJC18kjpRTv8";
const sol = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";

test("preserves the selected network and normalizes only hex addresses", () => {
  for (const [address, chain] of [[hex, "bnb"], [hex, "ethereum"], [tron, "tron"], [sol, "solana"]]) {
    assert.deepEqual(inspectAddress(address, chain), {
      ok: true, address, chain, normalized: address === hex ? hex.toLowerCase() : address,
    });
  }
});

test("rejects unsupported networks, bad TRON checksums and mismatched addresses", () => {
  assert.equal(inspectAddress(hex, undefined).ok, false);
  assert.equal(inspectAddress(hex, "evm").ok, false);
  assert.equal(inspectAddress("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa", "bitcoin").ok, false);
  assert.equal(inspectAddress(tron.slice(0,-1) + "9", "tron").ok, false);
  assert.equal(inspectAddress(sol, "tron").ok, false);
  assert.equal(inspectAddress(tron, "solana").ok, false);
  assert.equal(inspectAddress(hex, "solana").ok, false);
});

test("rejects mistyped mixed-case 0x addresses and accepts those without a checksum", () => {
  // Published EIP-55 examples.
  const valid = [
    "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed",
    "0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359",
    "0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB",
    "0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb",
  ];
  for (const chain of ["bnb", "ethereum"]) {
    for (const address of valid) {
      assert.equal(inspectAddress(address, chain).ok, true, address);
      assert.equal(inspectAddress(address.toLowerCase(), chain).ok, true);
      assert.equal(inspectAddress("0x" + address.slice(2).toUpperCase(), chain).ok, true);
    }
    assert.equal(inspectAddress("0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAee", chain).ok, false);
    assert.equal(inspectAddress("0x5AAeb6053F3E94C9b9A09f33669435E7Ef1BeAed", chain).ok, false);
  }
});

test("rejects secrets and junk", () => {
  for (const input of ["abandon ".repeat(11) + "about", "0x" + "a".repeat(64), "not-an-address", ""]) {
    assert.equal(inspectAddress(input, "ethereum").ok, false);
  }
});

test("unsupported addresses fail on every selectable network", () => {
  for (const address of [
    "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
    "3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy",
    "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq",
    "LM2WMpR1Rp6j3Sa59cMXMs1SPzj9eXpGc1",
    "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6u",
  ]) {
    for (const network of ["bnb", "ethereum", "solana", "tron"]) {
      assert.equal(inspectAddress(address, network).ok, false, address);
    }
  }
});
