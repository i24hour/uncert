import { randomInt } from "node:crypto";

// The database supplies one row per distinct eligible address.
// randomInt uses an exclusive upper bound and avoids modulo bias.
export function pickWinner<T>(eligible: readonly T[], chooseIndex: (size: number) => number = randomInt): T | null {
  if (eligible.length === 0) return null;
  return eligible[chooseIndex(eligible.length)];
}
