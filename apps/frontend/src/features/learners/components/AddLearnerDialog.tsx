import { useState, type FormEvent } from "react";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { errorDetail } from "@/shared/api/errors";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { Link } from "@/shared/router";

import { useAddLearner } from "../hooks/useAddLearner";
import { SIGN_IN_CARDS_PATH } from "../lib/paths";
import { SignInCardView } from "./SignInCardView";

/** Adds a learner to the open class over its learner list; their sign-in card shows once they are added. */
export function AddLearnerDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">{open ? <AddLearner onDone={() => onOpenChange(false)} /> : null}</DialogContent>
    </Dialog>
  );
}

function AddLearner({ onDone }: { onDone: () => void }) {
  const { currentWorkspace } = useTeachingWorkspace();
  const className = currentWorkspace?.class_name ?? "this class";
  const add = useAddLearner(currentWorkspace?.class_id ?? null);
  const [firstName, setFirstName] = useState("");
  const [surname, setSurname] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.mutate({ first_name: firstName, surname }, {
      onSuccess: () => {
        setFirstName("");
        setSurname("");
      },
    });
  };

  if (add.data) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>{add.data.full_name} is in {className}</DialogTitle>
          <DialogDescription>Give them this card to sign in with.</DialogDescription>
        </DialogHeader>
        <SignInCardView fullName={add.data.full_name} username={add.data.username} password={add.data.password} />
        <DialogFooter className="sm:justify-between">
          <Link href={SIGN_IN_CARDS_PATH} className={buttonVariants({ variant: "link", className: "px-0" })}>
            Print all the class's cards
          </Link>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => add.reset()}>
              Add another
            </Button>
            <Button onClick={onDone}>Done</Button>
          </div>
        </DialogFooter>
      </>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>Add a learner to {className}</DialogTitle>
        <DialogDescription>They will be in every subject {className} takes.</DialogDescription>
      </DialogHeader>
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="learner-first-name">First name</FieldLabel>
          <Input id="learner-first-name" required autoFocus value={firstName} onChange={(event) => setFirstName(event.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="learner-surname">Surname</FieldLabel>
          <Input id="learner-surname" required value={surname} onChange={(event) => setSurname(event.target.value)} />
        </Field>
      </FieldGroup>
      {add.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {errorDetail(add.error, "The learner could not be added.")}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" isLoading={add.isPending}>
          Add learner
        </Button>
      </DialogFooter>
    </form>
  );
}
