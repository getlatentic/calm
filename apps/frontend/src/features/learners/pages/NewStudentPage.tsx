import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { errorDetail } from "@/shared/api/errors";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Field, FieldGroup, FieldLabel } from "@/shared/components/ui/field";
import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { Link } from "@/shared/router";

import { addLearner } from "../api/signIns";
import { SIGN_IN_CARDS_PATH } from "../lib/paths";
import { SignInCardView } from "../components/SignInCardView";

/** ``/app/learners/new``: add a learner to the open class, with their sign-in. */
export function NewLearnerPage() {
  const { currentWorkspace } = useTeachingWorkspace();
  const queryClient = useQueryClient();
  const [firstName, setFirstName] = useState("");
  const [surname, setSurname] = useState("");
  const classId = currentWorkspace?.class_id ?? null;
  const add = useMutation({
    mutationFn: () => {
      if (!classId) throw new Error("Open a class first.");
      return addLearner(classId, { first_name: firstName.trim(), surname: surname.trim() });
    },
    onSuccess: () => {
      setFirstName("");
      setSurname("");
      void queryClient.invalidateQueries({ queryKey: ["learners", "class"] });
      void queryClient.invalidateQueries({ queryKey: ["class-sign-ins", classId] });
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.mutate();
  };

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col gap-6 px-4 py-8 sm:px-6">
      <PageHeader title="Add learner" />
      <form onSubmit={submit} className="flex flex-col gap-6">
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="learner-first-name">First name</FieldLabel>
            <Input id="learner-first-name" required value={firstName} onChange={(event) => setFirstName(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="learner-surname">Surname</FieldLabel>
            <Input id="learner-surname" required value={surname} onChange={(event) => setSurname(event.target.value)} />
          </Field>
        </FieldGroup>
        <Button type="submit" className="self-start" isLoading={add.isPending}>
          Add learner
        </Button>
        {add.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {errorDetail(add.error, "The learner could not be added.")}
          </p>
        ) : null}
      </form>
      {add.data ? (
        <section aria-label="Sign-in card" className="flex flex-col gap-3">
          <p className="text-sm text-foreground">Added. Give {add.data.full_name} this card:</p>
          <SignInCardView
            fullName={add.data.full_name}
            username={add.data.username}
            password={add.data.password}
          />
          <Link href={SIGN_IN_CARDS_PATH} className={buttonVariants({ variant: "link", size: "sm" })}>
            All the class's sign-in cards
          </Link>
        </section>
      ) : null}
    </div>
  );
}
