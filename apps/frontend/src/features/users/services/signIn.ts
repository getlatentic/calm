import type { UserSummary } from "../types";

/** A learner's account carries a placeholder address on the reserved ``.invalid`` domain, not a real one. */
export function realEmail(email: null | string | undefined): null | string {
  return email && !email.endsWith(".invalid") ? email : null;
}

const METHOD_LABEL: Record<UserSummary["sign_in_method"], string> = {
  google: "Google",
  student_id: "Student ID",
  access_code: "Access code",
  none: "None (study record)",
  other: "Other",
};

/** How the user signs in, as the server tells it: never a credential, a learner's student ID at most. */
export function signInLabel(user: Pick<UserSummary, "sign_in_id" | "sign_in_method">): string {
  const label = METHOD_LABEL[user.sign_in_method];
  return user.sign_in_method === "student_id" && user.sign_in_id ? `${label} ${user.sign_in_id}` : label;
}
