const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * How a guest's class ends: each use moves its end on, so while it is in use the line says how many
 * unused days end it; in its last day, the hours, then the minutes, that are left.
 */
export function accessLeftText(endsAt: null | string | undefined, now: number): string {
  if (!endsAt) {
    return "Kept in this browser";
  }
  const left = Date.parse(endsAt) - now;
  if (left <= 0) {
    return "Access has ended";
  }
  if (left >= DAY) {
    return `Ends after ${Math.round(left / DAY)} days unused`;
  }
  if (left >= HOUR) {
    return `Access ends in ${Math.floor(left / HOUR)} h`;
  }
  return `Access ends in ${Math.max(1, Math.ceil(left / MINUTE))} min`;
}
