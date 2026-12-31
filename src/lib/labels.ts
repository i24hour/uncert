import type { Chain } from "./types";

export function chainLabel(chain: Chain): string {
  switch (chain) {
    case "bnb":
      return "BNB Smart Chain";
    case "tron":
      return "TRON";
    case "ethereum":
      return "Ethereum";
    case "solana":
      return "Solana (SOL)";
    default: {
      const exhaustive: never = chain;
      return exhaustive;
    }
  }
}

export function formatHour(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
    timeZoneName: "short",
  }).format(new Date(iso));
}
