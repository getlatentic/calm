import { ThisLesson } from "@/features/lesson-plan/components/ThisLesson";
import { Button } from "@/shared/components/ui/button";
import { ButtonRow } from "@/shared/components/ui/ButtonRow";
import { BackLink, NarrowPage, PageTitle } from "@/shared/components/ui/NarrowPage";
import { ErrorText, MutedText } from "@/shared/components/ui/Text";

import { ModeChoice } from "../components/ModeChoice";
import { NoteSources } from "../components/NoteSources";
import { type NoteOrigin, type ReuseLessonNote, useReuseLessonNote } from "../hooks/useReuseLessonNote";

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong.";

const ORIGINS: { hint: string; label: string; value: NoteOrigin; }[] = [
  {
    value: "lesson",
    label: "Another lesson's note",
    hint: "A note from a lesson of any class you teach",
  },
  {
    value: "evaluation",
    label: "The evaluation's lesson note",
    hint: "The lesson note the study used",
  },
];

function ReuseChoices({ reuse, lessonPeriodId }: { lessonPeriodId: string; reuse: ReuseLessonNote; }) {
  const { copy, chosen } = reuse;
  const nothingChosen = chosen === null;
  const useChosen = () => {
    if (chosen) copy.mutate(chosen);
  };
  if (reuse.needsApprovedPlan) {
    return (
      <MutedText>
        Approve this lesson&apos;s plan first. A note is made from an approved
        plan.
      </MutedText>
    );
  }
  return (
    <>
      <ThisLesson lessonPeriodId={lessonPeriodId} />
      <ModeChoice
        label="Where the note comes from"
        options={ORIGINS}
        value={reuse.origin}
        onPick={reuse.chooseOrigin}
      />
      <NoteSources lessonPeriodId={lessonPeriodId} reuse={reuse} />
      {copy.isError && <ErrorText role="alert">{errorMessage(copy.error)}</ErrorText>}
      <ButtonRow>
        <Button disabled={nothingChosen} isLoading={copy.isPending} onClick={useChosen}>
          Use this note
        </Button>
      </ButtonRow>
    </>
  );
}

/**
 * Use the lesson note of another lesson's plan as this plan's note. It can be copied where the
 * plans have the same steps, as when this plan was reused from that one.
 */
export function ReuseLessonNotePage({
  lessonPeriodId,
}: {
  lessonPeriodId: string;
}) {
  const reuse = useReuseLessonNote(lessonPeriodId);

  return (
    <NarrowPage>
      <BackLink href={`/app/lessons/${lessonPeriodId}`}>
        ‹ Back to the lesson
      </BackLink>
      <PageTitle
        size="sm"
        subtitle={
          <>
            Choose the lesson whose note you want. It is copied onto this
            lesson&apos;s plan, so the two plans need the same steps. You read
            it through and approve it as you would any note.
          </>
        }
        title="Use an existing lesson note"
      />
      <ReuseChoices lessonPeriodId={lessonPeriodId} reuse={reuse} />
    </NarrowPage>
  );
}
