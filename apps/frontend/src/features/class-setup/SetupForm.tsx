import { useId } from "react";

import type { WorkspaceClass } from "@/features/workspaces/api";

import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";
import { Input } from "@/shared/components/ui/input";
import { OptionSelect } from "@/shared/components/ui/option-select";

import type { Curriculum } from "./api";

import { FIELD_CLASS, FieldLabel, FieldStack, Notice, WrappingLabel } from "./ClassSetupParts";
import { classOptions, curriculumOptions } from "./setupChoices";
import { TermChoice } from "./TermChoice";
import { NEW_CLASS, useClassSetup } from "./useClassSetup";

const NAME_FIELD = {
  required: true,
  maxLength: 32,
  placeholder: "JSS1 Gold",
  "data-testid": "class-name",
  className: FIELD_CLASS,
};

/** What is asked once the class has curricula to be taught: which, a name for a new class, the term. */
function OfferedFields({ setup }: { setup: ReturnType<typeof useClassSetup> }) {
  const curriculumId = useId();
  const curriculumChoices = curriculumOptions(setup.offered);
  const needsName = !setup.classroom;
  const submitLabel = setup.classroom ? "Add subject" : "Set up class";
  return (
    <>
      <FieldStack>
        <FieldLabel htmlFor={curriculumId}>Curriculum</FieldLabel>
        <OptionSelect
          className={FIELD_CLASS}
          id={curriculumId}
          options={curriculumChoices}
          value={setup.curriculum?.course_id}
          onValueChange={setup.setCourseId}
        />
      </FieldStack>
      {needsName && (
        <WrappingLabel title="Class name">
          <Input {...NAME_FIELD} value={setup.name} onChange={(event) => setup.setName(event.target.value)} />
        </WrappingLabel>
      )}
      <TermChoice term={setup.chosenTerm} terms={setup.terms} onPick={setup.setTerm} />
      <Button className="self-start" data-testid="class-setup-submit" isLoading={setup.setUp.isPending} type="submit">
        {submitLabel}
      </Button>
    </>
  );
}

export function SetupForm({
  workspaceId,
  curricula,
  classes,
}: {
  classes: WorkspaceClass[];
  curricula: Curriculum[];
  workspaceId: string;
}) {
  const setup = useClassSetup({ workspaceId, curricula, classes });
  const classFieldId = useId();
  const hasClasses = classes.length > 0;
  const classChoices = classOptions(classes, NEW_CLASS);
  const nothingOffered = setup.offered.length === 0;
  const hasOffers = !nothingOffered;

  return (
    <form className="flex flex-col gap-5" onSubmit={setup.submit}>
      {hasClasses && (
        <FieldStack>
          <FieldLabel htmlFor={classFieldId}>Class</FieldLabel>
          <OptionSelect
            className={FIELD_CLASS}
            id={classFieldId}
            options={classChoices}
            value={setup.classId}
            onValueChange={setup.setClassId}
          />
        </FieldStack>
      )}
      {nothingOffered && <Notice>{setup.classroom?.name} is taught every curriculum on hand for its grade.</Notice>}
      {hasOffers && <OfferedFields setup={setup} />}
      {setup.setUp.isError && (
        <ErrorMessage alert>{errorDetail(setup.setUp.error, "The class could not be set up.")}</ErrorMessage>
      )}
    </form>
  );
}
