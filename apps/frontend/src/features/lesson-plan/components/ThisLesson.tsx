import { useLessonHome } from "@/features/lesson-home/hooks/useLessonHome";
import { BodyText, MutedText } from "@/shared/components/ui/Text";

/** Names the lesson a page is for, so a teacher can match it to the lesson they take from. */
export function ThisLesson({ lessonPeriodId }: { lessonPeriodId: string }) {
  const { lesson } = useLessonHome(lessonPeriodId);
  if (!lesson) {
    return null;
  }
  return (
    <BodyText className="border border-border bg-card px-3 py-2">
      <MutedText as="span" size="sm">
        For this lesson:{" "}
      </MutedText>
      <span className="font-semibold">{lesson.title}</span>
      <MutedText as="span"> · week {lesson.week}</MutedText>
    </BodyText>
  );
}
