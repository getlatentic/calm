import { type FormEvent, useState } from "react";

import { roleLabel } from "../services/roleLabel";
import { createErrorMessage, createUserCopy, learnerOptions } from "../services/userView";
import { ONBOARDABLE_ROLES, type OnboardableRole } from "../types";
import { useCreateUser, usePickableLearners } from "./useUsers";

const ROLE_OPTIONS = ONBOARDABLE_ROLES.map((each) => ({ value: each, label: roleLabel(each) }));

/** The add-a-person form: what was typed, the learners a student can be tied to, and the request that creates the person. */
export function useCreateUserForm(onSuccess: () => void) {
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<OnboardableRole>("teacher");
  const [studentId, setStudentId] = useState("");
  const create = useCreateUser();
  const learners = usePickableLearners(role === "student");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    await create.mutateAsync({
      code: code.trim() || null,
      email: email.trim(),
      full_name: fullName.trim() || null,
      role,
      student_id: role === "student" ? studentId : null,
    });
    setCode("");
    setEmail("");
    setFullName("");
    setStudentId("");
    onSuccess();
  };

  return {
    code,
    setCode,
    email,
    setEmail,
    fullName,
    setFullName,
    role,
    setRole,
    roleOptions: ROLE_OPTIONS,
    copy: createUserCopy(role),
    learners,
    learnerChoices: learnerOptions(learners.data ?? []),
    selectedLearner: studentId || null,
    chooseLearner: (next: unknown) => {
      if (typeof next === "string") {
        setStudentId(next);
      }
    },
    isCreating: create.isPending,
    createError: create.isError ? createErrorMessage(create.error) : null,
    submit,
  };
}
