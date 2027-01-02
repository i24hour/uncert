export type Chain = "bnb" | "tron" | "ethereum" | "solana";

export type PoolEntry = {
  id: number;
  referralCode: string;
  referralCount: number;
  address: string;
  truncated: string;
  chain: Chain;
  isSample: boolean;
  submittedAt: string;
};

export type Winner = {
  hourStart: string;
  address: string;
  truncated: string;
  chain: Chain;
  isSample: boolean;
  drawnAt: string;
};

export type DrawState = {
  now: string;
  currentHourStart: string;
  nextDrawAt: string;
  pool: PoolEntry[];
  /** Entries that can win the next draw: the pool minus addresses that won in the last 24 hours. */
  eligibleCount: number;
  latestWinner: Winner | null;
  history: Winner[];
  skippedHours: number;
};
