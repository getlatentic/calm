export type LessonContextParts = {
  className?: null | string;
  gradeLevel?: null | string;
  lessonTitle?: null | string;
  schoolName?: null | string;
  subjectName?: null | string;
  term?: null | string;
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
