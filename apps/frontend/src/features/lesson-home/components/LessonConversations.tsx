import { OverlineSection } from "@/shared/components/ui/Overline";
import { RuledLink, RuledList } from "@/shared/components/ui/RuledList";

import type { HomeRow } from "../lib/lessonHome";

import { useLessonHome } from "../hooks/useLessonHome";

/** Where a made thing opens: its page, or the page its review button goes to. Nothing for one not made. */
const pageOf = (row: HomeRow): string | undefined =>
  row.status === "locked" || row.status === "notStarted" || row.create
    ? undefined
    : (row.href ?? row.action?.href);

/**
 * The conversations of a lesson: the plan's, then each material's. Each has its own chat on its
 * own page, so this lists them and goes to the one wanted.
 */
export function LessonConversations({
  lessonPeriodId,
}: {
  lessonPeriodId: string;
}) {
  const { rows } = useLessonHome(lessonPeriodId);
  const made = [rows.plan, ...rows.materials].flatMap((row) => {
    const href = pageOf(row);
    return href ? [{ row, href }] : [];
  });
  if (made.length === 0) return null;

  return (
    <OverlineSection label="Conversations" level="h3" title="Conversations">
      <RuledList>
        {made.map(({ row, href }) => (
          <RuledLink
            key={row.key}
            hint="Open chat"
            href={href}
            title={row.title}
          />
        ))}
      </RuledList>
    </OverlineSection>
  );
}
