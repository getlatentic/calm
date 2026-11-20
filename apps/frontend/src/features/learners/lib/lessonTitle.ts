const PREFIX = /^.*?\bWeek\s+\d+\b.*?:\s*/i;
const WEEK = /\bWeek\s+(\d+)\b/i;

/** A lesson's own name, without the "JSS1 Mathematics Week 10 Session 1:" a plan's title opens with. */
export function lessonShort(title: string): string {
  const rest = title.replace(PREFIX, "").trim();
  return rest || title;
}

/** The week a lesson's title names, such as "10"; null when it names none. */
export function weekOf(title: string): string | null {
  return title.match(WEEK)?.[1] ?? null;
}
