import { STAFF_ROLE_LABELS } from "../types";

const ROLE_LABELS: Record<string, string> = { ...STAFF_ROLE_LABELS, rater: "Rater", student: "Student" };

/** What a role is called to a person. */
export const roleLabel = (role: string): string => ROLE_LABELS[role] ?? role;
