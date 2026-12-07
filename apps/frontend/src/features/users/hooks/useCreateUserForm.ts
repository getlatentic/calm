import { type FormEvent, useState } from "react";

import { roleLabel } from "../services/roleLabel";
import { createErrorMessage, createUserCopy, learnerOptions } from "../services/userView";
import { ONBOARDABLE_ROLES, type OnboardableRole } from "../types";
import { useCreatedAccessCode } from "./useCreatedAccessCode";
import { useCreateUser, usePickableLearners } from "./useUsers";

const ROLE_OPTIONS = ONBOARDABLE_ROLES.map((each) => ({ value: each, label: roleLabel(each) }));

/** A select's change handler that passes on only a text value. */
const whenText =
  (set: (value: string) => void) =>
  (next: unknown): void => {
    if (typeof next === "string") {
      set(next);
    }
  };

/** The add-a-person form: what was typed, the learners a student can be tied to, and the request that creates the person. */
export function useCreateUserForm(onSuccess: () => void) {
  const [wantsAccessCode, setWantsAccessCode] = useState(false);
  const createdCode = useCreatedAccessCode(onSuccess);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<OnboardableRole>("teacher");
  const [studentId, setStudentId] = useState("");
  const create = useCreateUser();
  const learners = usePickableLearners(role === "student");
  const copy = createUserCopy(role);
  const accessCode = copy.accessCodeRequired || wantsAccessCode;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const created = await create.mutateAsync({
      access_code: accessCode,
      email: email.trim(),
      full_name: fullName.trim() || null,
      role,
      student_id: role === "student" ? studentId : null,
    });
    setWantsAccessCode(false);
    setEmail("");
    setFullName("");
    setStudentId("");
    createdCode.created(created.access_code);
  };

  return {
    accessCode,
    setWantsAccessCode,
    createdCode,
    email,
    setEmail,
    fullName,
    setFullName,
    role,
    setRole,
    roleOptions: ROLE_OPTIONS,
    copy,
    learners,
    learnerChoices: learnerOptions(learners.data ?? []),
    selectedLearner: studentId || null,
    chooseLearner: whenText(setStudentId),
    isCreating: create.isPending,
    createError: create.isError ? createErrorMessage(create.error) : null,
    submit,
  };
}
