export const FIRST_DRAW = "2027-01-05T00:00:00+05:30";
export const FIRST_DRAW_MS = Date.parse(FIRST_DRAW);
const HOUR = 3_600_000;

// The first round includes all advance entries. Later rounds align to IST.
export function roundStart(date: Date): Date {
  const elapsed = Math.floor((date.getTime() - FIRST_DRAW_MS) / HOUR);
  return new Date(FIRST_DRAW_MS + Math.max(-1, elapsed) * HOUR);
}

export function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * HOUR);
}

export function iso(date: Date): string {
  return date.toISOString();
}

export function launchCountdown(ms: number): string[] {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  return [
    Math.floor(seconds / 86400),
    Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ].map(n => String(n).padStart(2, "0"));
}
