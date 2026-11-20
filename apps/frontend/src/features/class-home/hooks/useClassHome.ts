import { useQueries } from "@tanstack/react-query";

import { weekRows, type WeekRow } from "@/features/class-landing/lib/weeks";
import { findContent } from "@/features/content/api/content";
import { useContentTypes } from "@/features/content/hooks/useContent";
import { useSchemeOfWork } from "@/features/curriculum/hooks/useSchemeOfWork";
import { materialsToMake } from "@/features/lesson-home/lib/lessonHome";
import { usePendingPacks } from "@/features/pack-review/hooks/usePendingPacks";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { useLessonReviews } from "@/features/teaching-workspace/hooks/useLessonReviews";
import { useWorkspaceLessons } from "@/features/teaching-workspace/hooks/useWorkspaceLessons";

import { homeIdeas, weekNow, type Idea, type MaterialType } from "../lib/homeIdeas";
import { waitingItems, type WaitingItem } from "../lib/waitingItems";

export type ClassHome = {
  isLoading: boolean;
  classLabel: string;
  term: string | null;
  weeks: WeekRow[];
  /** The week the teacher is teaching: the current one by date, or else the one they are up to. */
  teachingWeek: WeekRow | null;
  materials: MaterialType[];
  /** The lessons with a plan drafted or approved. */
  planned: Set<string>;
  /** Where the class's name, grade, subject and term are changed. */
  settingsHref: string | null;
  ideas: Idea[];
  waiting: WaitingItem[];
};

/** Everything Home shows for the open class: the ideas to make, and what waits for the teacher. */
export function useClassHome(): ClassHome {
  const { currentWorkspace, isLoading: workspaceLoading } = useTeachingWorkspace();
  const scheme = useSchemeOfWork(currentWorkspace?.term_class_subject_id);
  const lessons = useWorkspaceLessons(currentWorkspace?.id ?? null);
  const { reviews } = useLessonReviews(currentWorkspace?.id ?? null);
  const types = useContentTypes(currentWorkspace?.school_id);
  const packs = usePendingPacks();

  const weeks = weekRows(scheme.data, reviews);
  const approvedVersion = new Map(
    lessons.lessons
      .filter((lesson) => lesson.latest_approved_version_id)
      .map((lesson) => [lesson.lesson_period_id, lesson.latest_approved_version_id as string]),
  );
  const approved = new Set(approvedVersion.keys());
  const drafted = new Set(reviews.filter((r) => r.plans_to_approve > 0).map((r) => r.lesson_period_id));
  const teachingWeek = weekNow(weeks, { approved, drafted }) ?? null;
  // Ideas come from the week being taught, so that is the week whose materials are looked up.
  const approvedThisWeek = (teachingWeek?.lessons ?? []).filter((lesson) => approvedVersion.has(lesson.id));
  const contents = useQueries({
    queries: approvedThisWeek.map((lesson) => ({
      queryKey: ["content", "lesson", approvedVersion.get(lesson.id) ?? null],
      queryFn: () => findContent(approvedVersion.get(lesson.id) as string),
    })),
  });
  const made = new Map(
    approvedThisWeek.map((lesson, index) => [
      lesson.id,
      new Set((contents[index]?.data ?? []).map((content) => content.type as string)),
    ]),
  );
  // A revision note is each learner's, made after the class test: it is reviewed, not proposed.
  const materials: MaterialType[] = materialsToMake(types.data ?? [])
    .filter((type) => type.type !== "revision-note")
    .map((type) => ({ type: type.type, label: type.label }));

  return {
    isLoading:
      workspaceLoading || scheme.isLoading || lessons.isLoading || types.isLoading ||
      contents.some((content) => content.isLoading),
    classLabel: [currentWorkspace?.class_name, currentWorkspace?.subject_name].filter(Boolean).join(" "),
    term: currentWorkspace?.term ?? null,
    weeks,
    teachingWeek,
    materials,
    planned: new Set([...approved, ...drafted]),
    settingsHref: currentWorkspace ? `/app/settings/workspaces/${currentWorkspace.school_id}/classes` : null,
    ideas: homeIdeas({
      weeks,
      approved,
      drafted,
      made,
      materials,
    }),
    waiting: waitingItems(weeks, packs.packs.length),
  };
}
