import type { ReactElement } from "react";

import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { assertNever } from "@/shared/lib/assertNever";

import {
  AllRecorded,
  EntryPageLayout,
  ErrorLine,
  PageIntro,
  Panel,
  PickerField,
  RosterNote,
  SavedBanner,
  SpacedPanel,
} from "../components/EntryPageParts";
import { ResponseEntryForm } from "../components/ResponseEntryForm";
import { useOnBehalfEntry } from "../hooks/useOnBehalfEntry";
import { studentIdOfChoice } from "../lib/entryFacts";
import { resolveEntryStage } from "../lib/entryViews";
import { readyEntryView } from "../lib/readyEntryView";

type Entry = ReturnType<typeof useOnBehalfEntry>;

function ReadyEntry({ entry, experimentId }: { entry: Entry; experimentId: string }) {
  const view = readyEntryView({
    context: entry.context.data,
    learners: entry.learners,
    available: entry.available,
    selected: entry.selected,
    selectedStudentId: entry.selectedStudentId,
    saveError: entry.enter.error,
  });
  const pickStudent = (choice: string) => entry.setSelectedStudentId(studentIdOfChoice(choice));

  return (
    <>
      {entry.savedFor && <SavedBanner>Saved {entry.savedFor}&apos;s responses.</SavedBanner>}

      <SpacedPanel>
        <PickerField studentLabel="Student">
          <OptionSelect
            id="on-behalf-student"
            options={view.options}
            value={view.pickedValue}
            onValueChange={pickStudent}
          />
        </PickerField>
        <RosterNote>{view.roster}</RosterNote>
      </SpacedPanel>

      {view.formStudent && (
        <Panel>
          <ResponseEntryForm
            key={view.formStudent.student_id}
            classwork={{ questions: entry.questions, onChange: entry.setQuestions }}
            lesson={{ items: view.items, objectives: view.objectives }}
            studentName={view.formStudent.full_name}
            submission={{ busy: entry.enter.isPending, onSubmit: entry.submit }}
          />
          {entry.enter.isError && <ErrorLine spaced>{view.saveError}</ErrorLine>}
        </Panel>
      )}
      {view.allRecorded && <AllRecorded href={`/app/experiment-plans/${experimentId}`} />}
    </>
  );
}

function EntryStageBody({ entry, experimentId }: { entry: Entry; experimentId: string }): ReactElement {
  const { context } = entry;
  const stage = resolveEntryStage({
    loading: entry.loading,
    contextLoaded: Boolean(context.data),
    contextFailed: context.isError,
  });

  switch (stage) {
    case "failed":
      return (
        <Panel>
          <ErrorLine>Could not load this lesson&apos;s classwork.</ErrorLine>
        </Panel>
      );
    case "loading":
      return (
        <Panel>
          <ContentSkeleton label="Loading the class" />
        </Panel>
      );
    case "ready":
      return <ReadyEntry entry={entry} experimentId={experimentId} />;
    default:
      return assertNever(stage);
  }
}

/**
 * Record students' classwork results on their behalf (FD-04): a researcher/teacher
 * picks a student, enters what they answered (per question or as scores), optionally
 * attaches their marked sheet, and saves — the system grades + derives learner state.
 */
export default function OnBehalfEntryPage({
  experimentId,
  planVersionId,
}: {
  experimentId: string;
  planVersionId: string;
}) {
  const entry = useOnBehalfEntry(experimentId, planVersionId);

  return (
    <EntryPageLayout>
      <PageIntro
        eyebrow="Classwork results"
        lede="Enter what each student answered on the classwork. Their scores drive each student's personalised revision note — no student login needed."
        title="Record results on behalf of students"
      />

      <EntryStageBody entry={entry} experimentId={experimentId} />
    </EntryPageLayout>
  );
}
