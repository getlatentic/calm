import { STAFF_ROLES, type StaffRole, type UserSummary } from "../types";

export const isStaffRole = (role: string): role is StaffRole => (STAFF_ROLES as readonly string[]).includes(role);

/** Only a staff member's role changes here, and never your own; a rater or a student keeps theirs. */
export const canChangeRole = (user: UserSummary, currentUserId: string | null): boolean =>
  isStaffRole(user.role) && user.id !== currentUserId;
