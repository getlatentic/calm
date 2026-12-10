const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** How long a guest has left, as "Access ends in 23 h"; whole hours, then minutes in the last hour. */
export function accessLeftText(endsAt: null | string | undefined, now: number): string {
  if (!endsAt) {
    return "Access ends within a day";
  }
  const left = Date.parse(endsAt) - now;
  if (left <= 0) {
    return "Access has ended";
  }
  if (left >= HOUR) {
    return `Access ends in ${Math.floor(left / HOUR)} h`;
  }
  return `Access ends in ${Math.max(1, Math.ceil(left / MINUTE))} min`;
}
