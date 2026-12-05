import type { WeekRow } from "@/features/class-landing/lib/weeks";

/** The lessons whose plan is approved, each with the plan version its materials are made from. */
export function approvedVersionsOf(
  lessons: { lesson_period_id: string; latest_approved_version_id?: string | null }[],
): Map<string, string> {
  return new Map(
    lessons.flatMap((lesson) =>
      lesson.latest_approved_version_id ? [[lesson.lesson_period_id, lesson.latest_approved_version_id] as const] : [],
    ),
  );
}

/** The lessons with a plan drafted and waiting for the teacher. */
export function draftedLessonsOf(reviews: { lesson_period_id: string; plans_to_approve: number }[]): Set<string> {
  return new Set(reviews.filter((review) => review.plans_to_approve > 0).map((review) => review.lesson_period_id));
}

/** The lessons of the teaching week that have an approved plan, with the version to look their materials up by. */
export function approvedLessonsOf(
  week: WeekRow | null,
  versions: Map<string, string>,
): { id: string; versionId: string }[] {
  return (week?.lessons ?? []).flatMap((lesson) => {
    const versionId = versions.get(lesson.id);
    return versionId ? [{ id: lesson.id, versionId }] : [];
  });
}

/** What the open class says about itself on Home: its name, term and where its settings are. */
export function workspaceFacts(
  workspace: { class_name?: string | null; subject_name: string; term?: string; school_id?: string | null } | null,
) {
  return {
    classLabel: [workspace?.class_name, workspace?.subject_name].filter(Boolean).join(" "),
    term: workspace?.term ?? null,
    settingsHref: workspace ? `/app/settings/workspaces/${workspace.school_id}/classes` : null,
  };
}
