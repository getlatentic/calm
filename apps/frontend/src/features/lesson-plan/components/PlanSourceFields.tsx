import { Button } from "@/shared/components/ui/button";
import { Row } from "@/shared/components/ui/Layout";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { ErrorText, MutedText } from "@/shared/components/ui/Text";
import { assertNever } from "@/shared/lib/assertNever";

import type { PlanSourceChoice } from "../hooks/usePlanSourceChoice";
import { lessonIdOfSelect, lessonSelectsOf, workspaceIdOfSelect } from "../lib/lessonSelects";
import { HiddenFileInput, SourceFieldset } from "./SourcePickerParts";

const CLASS_SELECT = { "aria-label": "Class", className: "w-auto" } as const;

const LESSON_SELECT = { "aria-label": "Lesson", className: "w-auto" } as const;

function LessonSelects({ choice }: { choice: PlanSourceChoice }) {
  const selects = lessonSelectsOf({
    workspaces: choice.workspaces.data,
    workspaceId: choice.workspaceId,
    lessons: choice.lessons,
    lessonId: choice.lessonId,
  });
  return (
    <Row gap={3} wrap align="stretch">
      <OptionSelect
        {...CLASS_SELECT}
        value={selects.workspaceValue}
        onValueChange={(value) => choice.chooseWorkspace(workspaceIdOfSelect(value))}
        options={selects.workspaceOptions}
      />
      <OptionSelect
        {...LESSON_SELECT}
        disabled={selects.lessonsDisabled}
        value={selects.lessonValue}
        onValueChange={(value) => choice.chooseLesson(lessonIdOfSelect(value))}
        options={selects.lessonOptions}
      />
    </Row>
  );
}

function LessonFields({ choice, allowFile }: { choice: PlanSourceChoice; allowFile: boolean }) {
  const loadFailedNote = allowFile ? " Use a plan file instead." : "";
  if (choice.workspaces.isError) {
    return (
      <SourceFieldset legend="Another lesson's plan">
        <ErrorText>
          Couldn&apos;t load the lessons that have plans.
          {loadFailedNote}
        </ErrorText>
      </SourceFieldset>
    );
  }
  return (
    <SourceFieldset legend="Another lesson's plan">
      <LessonSelects choice={choice} />
    </SourceFieldset>
  );
}

function FileFields({ file }: { file: PlanSourceChoice["file"] }) {
  const pickLabel = file.name ? "Choose another file" : "Choose a file";
  const nameLabel = file.name ?? "No file chosen";
  return (
    <SourceFieldset legend="A plan file">
      <HiddenFileInput
        inputRef={file.input}
        label="Plan file"
        accept=".json,application/json"
        onPick={file.pick}
      />
      <Row gap={3} wrap>
        <Button variant="secondary" size="sm" onClick={() => file.input.current?.click()}>
          {pickLabel}
        </Button>
        <MutedText as="span">{nameLabel}</MutedText>
      </Row>
      {file.error && <ErrorText>{file.error}</ErrorText>}
    </SourceFieldset>
  );
}

/** The fields for the source chosen: a lesson's plan, or a plan file. */
export function PlanSourceFields({ choice, allowFile }: { choice: PlanSourceChoice; allowFile: boolean }) {
  switch (choice.mode) {
    case "lesson":
      return <LessonFields choice={choice} allowFile={allowFile} />;
    case "file":
      return <FileFields file={choice.file} />;
    default:
      return assertNever(choice.mode);
  }
}
