export const MINUTE_MS = 60_000;
export const HOUR_MS = 3_600_000;
export const DAY_MS = 24 * HOUR_MS;

/**
 * Renders a wait as plain words, for example "2h 10m". Rounds up to the next
 * whole minute so a wait is never shown shorter than it is.
 */
export function formatWait(ms: number): string {
  if (ms <= 0) return "now";
  const totalMinutes = Math.ceil(ms / MINUTE_MS);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0 && days === 0) parts.push(`${minutes}m`);
  return parts.join(" ");
}

/** The distance between two purchase times in plain words: "30 min", or "1h 10m" from an hour up. */
export function formatGap(ms: number): string {
  const minutes = Math.round(Math.abs(ms) / MINUTE_MS);
  if (minutes < 60) return `${minutes} min`;
  return formatWait(minutes * MINUTE_MS);
}

/**
 * How long ago a purchase was, for a receipt card: "50 min ago", "8 hours ago", "3 days ago".
 * `ageMs` is now minus the purchase time, so a negative value is a purchase dated in the
 * future ("in 24 hours").
 */
export function formatAgo(ageMs: number): string {
  const abs = Math.abs(ageMs);
  const minutes = Math.round(abs / MINUTE_MS);
  if (minutes < 1) return "just now";
  let amount: string;
  if (minutes < 60) {
    amount = `${minutes} min`;
  } else if (abs < 2 * DAY_MS) {
    const hours = Math.round(abs / HOUR_MS);
    amount = `${hours} ${hours === 1 ? "hour" : "hours"}`;
  } else {
    amount = `${Math.round(abs / DAY_MS)} days`;
  }
  return ageMs < 0 ? `in ${amount}` : `${amount} ago`;
}
