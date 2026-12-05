import { assertNever } from "@/shared/lib/assertNever";

export type ClassStanding = "empty" | "filled" | "unknown";

/** Unknown until the first page arrives, so the table's skeleton shows meanwhile. */
export function classStanding(classSize: number | undefined): ClassStanding {
  if (classSize === undefined) {
    return "unknown";
  }
  return classSize > 0 ? "filled" : "empty";
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** The line under the title: the class size once known, or that the class is empty. */
export function classLede(classSize: number | undefined): string | undefined {
  const standing = classStanding(classSize);
  switch (standing) {
    case "empty":
      return "No learners yet";
    case "filled":
      return `${plural(classSize ?? 0, "learner")}, those who need the most help first, by their latest class test`;
    case "unknown":
      return undefined;
    default:
      return assertNever(standing);
  }
}

/** What the table says when it has no rows or did not load; a search names what was searched for. */
export function classTableMessages(search: string): { empty: string; error: string } {
  const searched = search.trim();
  return {
    empty: searched ? `No learner’s name holds “${searched}”.` : "No learners here.",
    error: "The learners did not load. Refresh to try again.",
  };
}
