import assert from "node:assert/strict";
import test from "node:test";
import { addHours, launchCountdown, roundStart } from "./hours.ts";

test("advance entries count toward midnight IST and the timer rolls over hourly", () => {
  const next = (now: string) => addHours(roundStart(new Date(now)), 1).toISOString();
  assert.equal(next("2026-12-31T00:00Z"), "2027-01-04T18:30:00.000Z");
  assert.equal(next("2027-01-04T18:29:59.999Z"), "2027-01-04T18:30:00.000Z");
  assert.equal(next("2027-01-04T18:30Z"), "2027-01-04T19:30:00.000Z");
  assert.equal(next("2027-01-04T19:30Z"), "2027-01-04T20:30:00.000Z");
});

test("countdown includes full days and never reaches zero early", () => {
  assert.deepEqual(launchCountdown(90061000), ["01", "01", "01", "01"]);
  assert.deepEqual(launchCountdown(1), ["00", "00", "00", "01"]);
  assert.deepEqual(launchCountdown(-1), ["00", "00", "00", "00"]);
});
