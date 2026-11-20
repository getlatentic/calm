import { useState, type FormEvent } from "react";

import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";

import type { WorkspaceClass } from "./api";
import type { useWorkspaceTeaching } from "./useWorkspaces";

type Rename = ReturnType<typeof useWorkspaceTeaching>["rename"];

/** The class's name, which its owner changes, such as "JSS1" to "JSS1 Gold". */
export function RenameClass({ classroom, rename, onDone }: { classroom: WorkspaceClass; rename: Rename; onDone: () => void }) {
  const [name, setName] = useState(classroom.name);
  const id = `class-name-${classroom.class_id}`;
  const save = (event: FormEvent) => {
    event.preventDefault();
    rename.mutate({ classId: classroom.class_id, name }, { onSuccess: onDone });
  };
  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <Field data-invalid={rename.isError || undefined}>
        <FieldLabel htmlFor={id}>Class name</FieldLabel>
        <Input id={id} value={name} maxLength={32} required onChange={(event) => setName(event.target.value)} data-testid="class-name-input" />
        <FieldDescription>Learners see it, and it is on their sign-in cards.</FieldDescription>
        {rename.isError ? <FieldError>{errorDetail(rename.error, "The name could not be saved.")}</FieldError> : null}
      </Field>
      <div className="flex gap-2">
        <Button type="submit" size="sm" isLoading={rename.isPending} data-testid="class-name-save">
          Save
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
