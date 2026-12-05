const REVIEW_WORD = {
  approved: "Approved",
  pending: "Waiting for your review",
  rejected: "Rejected",
} as const;

type MadeItem = {
  id: string;
  review_status: keyof typeof REVIEW_WORD;
  type: string;
};

export type MadeMaterialRow = { id: string; name: string; standing: string };

/** Each material made from a plan: its kind as a teacher names it, and where its review stands. */
export function madeMaterialRowsOf(
  items: readonly MadeItem[],
  typeLabels: ReadonlyMap<string, string>,
): MadeMaterialRow[] {
  return items.map((item) => ({
    id: item.id,
    name: typeLabels.get(item.type) ?? item.type,
    standing: REVIEW_WORD[item.review_status],
  }));
}

type LessonContentItem = MadeItem & { level: string };

/** The class-level materials made from a plan, which an approval's withdrawal leaves as they are. */
export function classMaterialRowsOf(
  items: readonly LessonContentItem[],
  types: readonly { label: string; type: string; }[],
): MadeMaterialRow[] {
  const labels = new Map(types.map((info) => [info.type, info.label]));
  return madeMaterialRowsOf(
    items.filter((item) => item.level === "class"),
    labels,
  );
}
