import { Button } from "@/shared/components/ui/button";
import type { LessonVersionSummary } from "@/features/student/api/exitAssessment";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

import { lessonChoiceLabel } from "@/features/student/lib/exitAssessmentRows";

import { LeadText } from "./PageParts";

type Props = {
  lessons: LessonVersionSummary[];
  isLoading: boolean;
  onSelect: (versionId: string) => void;
};

function PickerSection({ children }: { children: React.ReactNode }) {
  return <section className="flex flex-col gap-3">{children}</section>;
}

function PickerHeading({ children }: { children: React.ReactNode }) {
  return <h2 className="text-lg font-semibold text-foreground">{children}</h2>;
}

function LessonChoices({ children }: { children: React.ReactNode }) {
  return <ul className="flex flex-col gap-2">{children}</ul>;
}

function LessonChoice({ lesson, onSelect }: { lesson: LessonVersionSummary; onSelect: () => void }) {
  return (
    <li>
      <Button
        variant="ghost"
        onClick={onSelect}
        className="h-auto w-full flex-col items-start gap-0 rounded-2xl border-border bg-card p-4 text-left text-base font-normal whitespace-normal hover:border-primary hover:bg-card"
      >
        <span className="font-medium text-foreground">{lessonChoiceLabel(lesson)}</span>
        <span className="block text-sm text-muted-foreground">{lesson.version_id}</span>
      </Button>
    </li>
  );
}

/** Step 1: let the student pick the lesson they just finished. */
export function ExitAssessmentLessonPicker({ lessons, isLoading, onSelect }: Props) {
  const noneAvailable = !isLoading && lessons.length === 0;
  return (
    <PickerSection>
      <PickerHeading>Pick the lesson you just finished</PickerHeading>
      {isLoading && <ContentSkeleton label="Loading lessons" />}
      {noneAvailable && <LeadText>No lessons available yet.</LeadText>}
      <LessonChoices>
        {lessons.map((lesson) => (
          <LessonChoice key={lesson.version_id} lesson={lesson} onSelect={() => onSelect(lesson.version_id)} />
        ))}
      </LessonChoices>
    </PickerSection>
  );
}
