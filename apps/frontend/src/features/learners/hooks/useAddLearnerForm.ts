import { useState, type FormEvent } from "react";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";

import { useAddLearner } from "./useAddLearner";

/** The open class, the name being typed, and adding that learner to the class. */
export function useAddLearnerForm() {
  const { currentWorkspace } = useTeachingWorkspace();
  const add = useAddLearner(currentWorkspace?.class_id ?? null);
  const [firstName, setFirstName] = useState("");
  const [surname, setSurname] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.mutate(
      { first_name: firstName, surname },
      {
        onSuccess: () => {
          setFirstName("");
          setSurname("");
        },
      },
    );
  };
  return {
    className: currentWorkspace?.class_name ?? "this class",
    added: add.data,
    addAnother: () => add.reset(),
    isPending: add.isPending,
    isError: add.isError,
    error: add.error,
    firstName,
    setFirstName,
    surname,
    setSurname,
    submit,
  };
}
