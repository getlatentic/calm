import { useQueries } from "@tanstack/react-query";

import { type WeekRow, weekRows } from "@/features/class-landing/lib/weeks";
import { findContent } from "@/features/content/api/content";
import { useContentTypes } from "@/features/content/hooks/useContent";
import { useSchemeOfWork } from "@/features/curriculum/hooks/useSchemeOfWork";
import { materialsToMake } from "@/features/lesson-home/lib/lessonHome";
import { usePendingPacks } from "@/features/pack-review/hooks/usePendingPacks";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { useLessonReviews } from "@/features/teaching-workspace/hooks/useLessonReviews";
import { useWorkspaceLessons } from "@/features/teaching-workspace/hooks/useWorkspaceLessons";
import { useSearchParams } from "@/shared/router";

import { approvedLessonsOf, approvedVersionsOf, draftedLessonsOf, workspaceFacts } from "../lib/classHomeFacts";
import { focusLesson, focusWeek, LESSON_PARAM, type ShownLesson, WEEK_PARAM } from "../lib/focusWeek";
import { homeIdeas, type Idea, type MaterialType, weekNow } from "../lib/homeIdeas";
import { type WaitingItem, waitingItems } from "../lib/waitingItems";

export type ClassHome = {
  classLabel: string;
  ideas: Idea[];
  isLoading: boolean;
  materials: MaterialType[];
  /** Where the class's name, grade, subject and term are changed. */
  settingsHref: null | string;
  /** The lesson the ask box is about: the one in the address, else the shown week's first. */
  shownLesson: null | ShownLesson;
  /** The week Home is about: the one in the address, else the teaching week. */
  shownWeek: null | WeekRow;
  /** The week the teacher is teaching: the current one by date, or else the one they are up to. */
  teachingWeek: null | WeekRow;
  term: null | string;
  waiting: WaitingItem[];
  weeks: WeekRow[];
};

/** The material types already made for each of the given lessons, looked up by their approved plan version. */
function useMadeInWeek(lessons: { id: string; versionId: string }[]) {
  const contents = useQueries({
    queries: lessons.map((lesson) => ({
      queryKey: ["content", "lesson", lesson.versionId],
      queryFn: () => findContent(lesson.versionId),
    })),
  });
  const made = new Map(
    lessons.map((lesson, index) => [lesson.id, new Set((contents[index]?.data ?? []).map((content) => content.type))]),
  );
  return { made, isLoading: contents.some((content) => content.isLoading) };
}

/** Everything Home shows for the open class: the ideas to make, and what waits for the teacher. */
export function useClassHome(): ClassHome {
  const { currentWorkspace, isLoading: workspaceLoading } = useTeachingWorkspace();
  const scheme = useSchemeOfWork(currentWorkspace?.term_class_subject_id);
  const lessons = useWorkspaceLessons(currentWorkspace?.id ?? null);
  const { reviews } = useLessonReviews(currentWorkspace?.id ?? null);
  const types = useContentTypes(currentWorkspace?.school_id);
  const packs = usePendingPacks();
  const params = useSearchParams();

  const weeks = weekRows(scheme.data, reviews);
  const versions = approvedVersionsOf(lessons.lessons);
  const approved = new Set(versions.keys());
  const drafted = draftedLessonsOf(reviews);
  const teachingWeek = weekNow(weeks, { approved, drafted }) ?? null;
  const shownWeek = focusWeek(weeks, params.get(WEEK_PARAM), teachingWeek);
  // Ideas come from the week shown, so that is the week whose materials are looked up.
  const thisWeek = useMadeInWeek(approvedLessonsOf(shownWeek, versions));
  // A revision note is each learner's, made after the class test: it is reviewed, not proposed.
  const materials: MaterialType[] = materialsToMake(types.data ?? [])
    .filter((type) => type.type !== "revision-note")
    .map((type) => ({ type: type.type, label: type.label }));
  const loading = [workspaceLoading, scheme.isLoading, lessons.isLoading, types.isLoading, thisWeek.isLoading];

  return {
    isLoading: loading.some(Boolean),
    ...workspaceFacts(currentWorkspace),
    weeks,
    teachingWeek,
    shownWeek,
    shownLesson: focusLesson(shownWeek, params.get(LESSON_PARAM)),
    materials,
    ideas: homeIdeas({ weeks, week: shownWeek, approved, drafted, made: thisWeek.made, materials }),
    waiting: waitingItems(weeks, packs.packs.length),
  };
}
