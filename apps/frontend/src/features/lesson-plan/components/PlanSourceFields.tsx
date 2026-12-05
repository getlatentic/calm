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
    <Row wrap align="stretch" gap={3}>
      <OptionSelect
        {...CLASS_SELECT}
        options={selects.workspaceOptions}
        value={selects.workspaceValue}
        onValueChange={(value) => choice.chooseWorkspace(workspaceIdOfSelect(value))}
      />
      <OptionSelect
        {...LESSON_SELECT}
        disabled={selects.lessonsDisabled}
        options={selects.lessonOptions}
        value={selects.lessonValue}
        onValueChange={(value) => choice.chooseLesson(lessonIdOfSelect(value))}
      />
    </Row>
  );
}

function LessonFields({ choice, allowFile }: { allowFile: boolean; choice: PlanSourceChoice; }) {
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
        accept=".json,application/json"
        inputRef={file.input}
        label="Plan file"
        onPick={file.pick}
      />
      <Row wrap gap={3}>
        <Button size="sm" variant="secondary" onClick={() => file.input.current?.click()}>
          {pickLabel}
        </Button>
        <MutedText as="span">{nameLabel}</MutedText>
      </Row>
      {file.error && <ErrorText>{file.error}</ErrorText>}
    </SourceFieldset>
  );
}

/** The fields for the source chosen: a lesson's plan, or a plan file. */
export function PlanSourceFields({ choice, allowFile }: { allowFile: boolean; choice: PlanSourceChoice; }) {
  switch (choice.mode) {
    case "file":
      return <FileFields file={choice.file} />;
    case "lesson":
      return <LessonFields allowFile={allowFile} choice={choice} />;
    default:
      return assertNever(choice.mode);
  }
}
