export type LessonContextParts = {
  schoolName?: string | null;
  className?: string | null;
  subjectName?: string | null;
  gradeLevel?: string | null;
  term?: string | null;
  lessonTitle?: string | null;
};

const UNAVAILABLE = "Lesson context unavailable";

/** School · class · subject · grade · term without blanks or repeats, then the lesson title. */
export function contextLine(context: LessonContextParts | undefined): string {
  const parts = [
    context?.schoolName,
    context?.className,
    context?.subjectName,
    context?.gradeLevel,
    context?.term,
  ].filter((part, index, all) => Boolean(part) && all.indexOf(part) === index);
  const places = parts.length ? parts.join(" · ") : UNAVAILABLE;
  const title = context?.lessonTitle ? ` — ${context.lessonTitle}` : "";
  return `${places}${title}`;
}
