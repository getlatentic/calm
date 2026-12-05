import type { LessonProgress } from "./parts/LessonList";

export type LessonsView =
  | { all: boolean; kind: "empty" }
  | { kind: "lessons"; lessons: LessonProgress[] }
  | { kind: "loading" }
  | { kind: "signed-out" };

/** Which one thing the teacher's lessons page shows. */
export function lessonsView({
  signedOut,
  loading,
  lessons,
  all,
}: {
  all: boolean;
  lessons: LessonProgress[];
  loading: boolean;
  signedOut: boolean;
}): LessonsView {
  if (signedOut) {
    return { kind: "signed-out" };
  }
  if (loading) {
    return { kind: "loading" };
  }
  if (lessons.length === 0) {
    return { kind: "empty", all };
  }
  return { kind: "lessons", lessons };
}

const EMPTY_COPY = {
  all: { heading: "No lessons yet", detail: "When a lesson is queued for you it lands here." },
  toPrepare: {
    heading: "You're all caught up",
    detail: "No lessons need preparing right now. When a new lesson is queued for you it lands here.",
  },
} as const;

/** What the lessons page says when its list is empty: all lessons, or only those to prepare. */
export function emptyLessonsCopy(all: boolean) {
  return all ? EMPTY_COPY.all : EMPTY_COPY.toPrepare;
}
