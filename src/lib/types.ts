export type Chain = "bitcoin" | "evm" | "solana";

export type PoolEntry = {
  id: number;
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
  latestWinner: Winner | null;
  history: Winner[];
  skippedHours: number;
};
