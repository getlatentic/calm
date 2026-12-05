import type { ReactElement } from "react";

import { AttachmentField } from "@/shared/components/ui/AttachmentField";
import { Button } from "@/shared/components/ui/button";
import { assertNever } from "@/shared/lib/assertNever";

import type { OnBehalfItem, OnBehalfObjective, OnBehalfRequest } from "../api/onBehalf";
import type { WorkedQuestion } from "../lib/markedWork";

import { useResponseEntry } from "../hooks/useResponseEntry";
import { ChosenAnswers } from "./ChosenAnswers";
import { ClassworkQuestions } from "./ClassworkQuestions";
import { MarkedWorkForm } from "./MarkedWorkForm";
import { EntryHeader, ModeTab, ModeTabs, RecordingFor, Stack } from "./ResponseParts";
import { ScoreEntry } from "./ScoreEntry";

type EntryBodyProps = {
  entry: ReturnType<typeof useResponseEntry>;
  items: OnBehalfItem[];
  objectives: OnBehalfObjective[];
  onQuestionsChange: (questions: WorkedQuestion[]) => void;
  questions: WorkedQuestion[];
};

/** The entry the open mode asks for: marked work, a choice per question, or a score per objective. */
function EntryBody({ entry, items, objectives, questions, onQuestionsChange }: EntryBodyProps): ReactElement {
  switch (entry.mode) {
    case "chosen":
      return <ChosenAnswers answers={entry.answers} items={items} onChoose={entry.choose} />;
    case "score":
      return <ScoreEntry objectives={objectives} scores={entry.scores} onChange={entry.setScores} />;
    case "work":
      return (
        <Stack gap={5}>
          <ClassworkQuestions objectives={objectives} questions={questions} onChange={onQuestionsChange} />
          <MarkedWorkForm marks={entry.marks} questions={questions} onMark={entry.mark} />
        </Stack>
      );
    default:
      return assertNever(entry.mode);
  }
}

/** The tabs that choose how the student's responses are entered. */
function EntryModes({ entry }: { entry: ReturnType<typeof useResponseEntry> }) {
  const isChosen = entry.mode === "chosen";
  const isWork = entry.mode === "work";
  const isScore = entry.mode === "score";
  return (
    <ModeTabs>
      {entry.hasItems && (
        <ModeTab active={isChosen} onClick={() => entry.setMode("chosen")}>
          Per question
        </ModeTab>
      )}
      <ModeTab active={isWork} onClick={() => entry.setMode("work")}>
        Marked work
      </ModeTab>
      <ModeTab active={isScore} onClick={() => entry.setMode("score")}>
        Score only
      </ModeTab>
    </ModeTabs>
  );
}

/**
 * Record one student's responses: per-question chosen options (full signal) or, as
 * a fallback, per-objective scores (band only). The teacher reads the student's
 * marked sheet and can attach a photo of it.
 */
export function ResponseEntryForm({
  studentName,
  lesson,
  classwork,
  submission,
}: {
  /** The classwork's worked questions, kept by the page so they last from one student to the next. */
  classwork: { onChange: (questions: WorkedQuestion[]) => void; questions: WorkedQuestion[] };
  lesson: { items: OnBehalfItem[]; objectives: OnBehalfObjective[] };
  studentName: string;
  submission: { busy: boolean; onSubmit: (payload: Omit<OnBehalfRequest, "student_id">) => void };
}) {
  const { items, objectives } = lesson;
  const { questions } = classwork;
  const entry = useResponseEntry({ items, objectives, questions, onSubmit: submission.onSubmit });
  const cannotSave = !entry.canSave;

  return (
    <Stack gap={5}>
      <EntryHeader>
        <RecordingFor studentName={studentName} />
        <EntryModes entry={entry} />
      </EntryHeader>

      <EntryBody
        entry={entry}
        items={items}
        objectives={objectives}
        questions={questions}
        onQuestionsChange={classwork.onChange}
      />

      <AttachmentField
        kind="student_answer_sheet"
        label="Photo of the student's marked sheet (optional)"
        value={entry.attachmentId}
        onChange={entry.setAttachmentId}
      />

      <Button disabled={cannotSave} isLoading={submission.busy} onClick={entry.save}>
        Save responses
      </Button>
    </Stack>
  );
}
