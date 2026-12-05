import { type ComponentProps, type FormEvent, useState } from "react";

import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";

import type { WorkspaceClass } from "./api";
import type { useWorkspaceTeaching } from "./useWorkspaces";

import { InlineRow } from "./WorkspaceParts";

type Rename = ReturnType<typeof useWorkspaceTeaching>["rename"];

/** The class's name, which its owner changes, such as "JSS1" to "JSS1 Gold". */
export function RenameClass({
  classroom,
  rename,
  onDone,
}: {
  classroom: WorkspaceClass;
  onDone: () => void;
  rename: Rename;
}) {
  const [name, setName] = useState(classroom.name);
  const id = `class-name-${classroom.class_id}`;
  const save = (event: FormEvent) => {
    event.preventDefault();
    rename.mutate({ classId: classroom.class_id, name }, { onSuccess: onDone });
  };
  const invalid = rename.isError || undefined;
  const nameInput = {
    id,
    value: name,
    maxLength: 32,
    required: true,
    onChange: (event) => setName(event.target.value),
  } satisfies ComponentProps<typeof Input>;
  return (
    <form className="flex flex-col gap-3" onSubmit={save}>
      <Field data-invalid={invalid}>
        <FieldLabel htmlFor={id}>Class name</FieldLabel>
        <Input {...nameInput} data-testid="class-name-input" />
        <FieldDescription>Learners see it, and it is on their sign-in cards.</FieldDescription>
        {rename.isError && <FieldError>{errorDetail(rename.error, "The name could not be saved.")}</FieldError>}
      </Field>
      <InlineRow>
        <Button data-testid="class-name-save" isLoading={rename.isPending} size="sm" type="submit">
          Save
        </Button>
        <Button size="sm" type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </InlineRow>
    </form>
  );
}
