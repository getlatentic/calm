import type { WeekRow } from "@/features/class-landing/lib/weeks";

/** One thing waiting for the teacher to review, and where to review it. */
export type WaitingItem = { detail: string; href: string; key: string; title: string; };

const LESSONS_SHOWN = 3;

/** What waits for the teacher: the class's personalised notes, then the lessons with a review. */
export function waitingItems(weeks: WeekRow[], notesToReview: number): WaitingItem[] {
  const notes: WaitingItem[] =
    notesToReview > 0
      ? [
          {
            key: "notes",
            title: `${notesToReview} personalised ${notesToReview === 1 ? "note" : "notes"} to review`,
            detail: "Learners see their notes after approval",
            href: "/app/pack-reviews",
          },
        ]
      : [];
  const lessons = weeks.flatMap((week) =>
    week.lessons
      .filter((lesson) => lesson.waiting)
      .map((lesson) => ({
        key: lesson.id,
        title: lesson.title,
        detail: `${lesson.waiting} · Week ${week.number}`,
        href: `/app/lessons/${lesson.id}`,
      })),
  );
  return [...notes, ...lessons.slice(0, LESSONS_SHOWN)];
}
