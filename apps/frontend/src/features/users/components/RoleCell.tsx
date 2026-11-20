import { OptionSelect } from "@/shared/components/ui/option-select";

import { useChangeUserRole } from "../hooks/useUsers";
import { STAFF_ROLE_LABELS, STAFF_ROLES, type StaffRole, type UserSummary } from "../types";

const isStaffRole = (role: string): role is StaffRole =>
  (STAFF_ROLES as readonly string[]).includes(role);

const ROLE_LABELS: Record<string, string> = { ...STAFF_ROLE_LABELS, rater: "Rater", student: "Student" };

/**
 * A user's role. A staff member other than you gets a menu that changes it on the spot; a rater
 * or a student, and you yourself, see the role only.
 */
export function RoleCell({ user, currentUserId }: { user: UserSummary; currentUserId: string | null }) {
  const change = useChangeUserRole();
  const editable = isStaffRole(user.role) && user.id !== currentUserId;

  if (!editable) {
    return <span className="text-sm text-foreground">{ROLE_LABELS[user.role] ?? user.role}</span>;
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <OptionSelect
        aria-label={`Role for ${user.full_name ?? user.email ?? "this user"}`}
        className="w-auto"
        size="sm"
        disabled={change.isPending}
        onValueChange={(role) => change.mutate({ userId: user.id, role: role as StaffRole })}
        options={STAFF_ROLES.map((role) => ({ value: role, label: STAFF_ROLE_LABELS[role] }))}
        value={user.role}
      />
      {change.isError ? (
        <p role="alert" className="text-xs text-destructive">
          The role did not change. Try again.
        </p>
      ) : null}
    </div>
  );
}
