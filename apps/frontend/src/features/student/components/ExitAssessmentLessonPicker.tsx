import { Button } from "@/shared/components/ui/button";
import type { LessonVersionSummary } from "@/features/student/api/exitAssessment";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

type Props = {
  lessons: LessonVersionSummary[];
  isLoading: boolean;
  onSelect: (versionId: string) => void;
};

/** Step 1: let the student pick the lesson they just finished. */
export function ExitAssessmentLessonPicker({ lessons, isLoading, onSelect }: Props) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-foreground">Pick the lesson you just finished</h2>
      {isLoading && <ContentSkeleton label="Loading lessons" />}
      {!isLoading && lessons.length === 0 && (
        <p className="text-muted-foreground">No lessons available yet.</p>
      )}
      <ul className="flex flex-col gap-2">
        {lessons.map((lesson) => (
          <li key={lesson.version_id}>
            <Button
              variant="ghost"
              onClick={() => onSelect(lesson.version_id)}
              className="h-auto w-full flex-col items-start gap-0 rounded-2xl border-border bg-card p-4 text-left text-base font-normal whitespace-normal hover:border-primary hover:bg-card"
            >
              <span className="font-medium text-foreground">
                {lesson.subject}
                {lesson.week ? ` · Week ${lesson.week}` : ""}
              </span>
              <span className="block text-sm text-muted-foreground">{lesson.version_id}</span>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
