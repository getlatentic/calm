import { useEffect, useRef } from "react";

import { errorDetail } from "@/shared/api/errors";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { Link } from "@/shared/router";

import type { useAddLearnerForm } from "../hooks/useAddLearnerForm";

import { SIGN_IN_CARDS_PATH } from "../lib/paths";
import { SignInCardView } from "./SignInCardView";

type Adding = ReturnType<typeof useAddLearnerForm>;
type Added = NonNullable<Adding["added"]>;

function AddLearnerFailure({ error }: { error: unknown }) {
  return (
    <p className="text-sm text-destructive" role="alert">
      {errorDetail(error, "The learner could not be added.")}
    </p>
  );
}

/** The learner is in the class: the card they sign in with, and what to do next. */
export function LearnerAdded({
  learner,
  className,
  onAddAnother,
  onDone,
}: {
  className: string;
  learner: Added;
  onAddAnother: () => void;
  onDone: () => void;
}) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {learner.full_name} is in {className}
        </DialogTitle>
        <DialogDescription>Give them this card to sign in with.</DialogDescription>
      </DialogHeader>
      <SignInCardView fullName={learner.full_name} password={learner.password} username={learner.username} />
      <DialogFooter className="sm:justify-between">
        <Link className={buttonVariants({ variant: "link", className: "px-0" })} href={SIGN_IN_CARDS_PATH}>
          Print all the class's cards
        </Link>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onAddAnother}>
            Add another
          </Button>
          <Button onClick={onDone}>Done</Button>
        </div>
      </DialogFooter>
    </>
  );
}

/** The two name fields, and the button that adds the learner. */
export function AddLearnerForm({ adding, onCancel }: { adding: Adding; onCancel: () => void }) {
  const firstNameRef = useRef<HTMLInputElement>(null);
  // The dialog opens ready for typing: the teacher adds a learner by typing a name.
  useEffect(() => {
    firstNameRef.current?.focus();
  }, []);
  return (
    <form className="flex flex-col gap-6" onSubmit={adding.submit}>
      <DialogHeader>
        <DialogTitle>Add a learner to {adding.className}</DialogTitle>
        <DialogDescription>They will be in every subject {adding.className} takes.</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="learner-first-name">First name</FieldLabel>
          <Input
            ref={firstNameRef}
            required
            id="learner-first-name"
            value={adding.firstName}
            onChange={(event) => adding.setFirstName(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="learner-surname">Surname</FieldLabel>
          <Input
            required
            id="learner-surname"
            value={adding.surname}
            onChange={(event) => adding.setSurname(event.target.value)}
          />
        </Field>
      </FieldGroup>
      {adding.isError && <AddLearnerFailure error={adding.error} />}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button isLoading={adding.isPending} type="submit">
          Add learner
        </Button>
      </DialogFooter>
    </form>
  );
}
