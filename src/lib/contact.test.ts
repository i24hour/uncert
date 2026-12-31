import test from "node:test";
import assert from "node:assert/strict";
import { inspectContact } from "./contact.ts";

test("requires a name and valid email", () => {
  for (const value of [{}, { name: "  ", email: "a@example.org" }, { name: "Ana" },
    { name: "Ana", email: "bad@" }, { name: "Ana", email: "a@example.org", phone: "abc" }]) {
    assert.ok("error" in inspectContact(value));
  }
});

test("keeps phone optional and preserves international numbers", () => {
  const input = { name: "Ana", email: "ana@example.org" };
  assert.deepEqual(inspectContact(input), { contact: { ...input, phone: null } });
  const phone = "+1 202 555 0100";
  assert.deepEqual(inspectContact({ ...input, phone }), { contact: { ...input, phone } });
});
