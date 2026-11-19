import { Badge } from "@/shared/components/ui/badge";
import { OptionSelect } from "@/shared/components/ui/option-select";

import { useChangeUserRole } from "../hooks/useUsers";
import { STAFF_ROLE_LABELS, STAFF_ROLES, type StaffRole, type UserSummary } from "../types";

const isStaffRole = (role: string): role is StaffRole =>
  (STAFF_ROLES as readonly string[]).includes(role);

/**
 * A user's role. A staff member other than you gets a menu that changes it on the spot; a rater
 * or a student, and you yourself, see the role only.
 */
export function RoleCell({ user, currentUserId }: { user: UserSummary; currentUserId: string | null }) {
  const change = useChangeUserRole();
  const editable = isStaffRole(user.role) && user.id !== currentUserId;

  if (!editable) {
    return <Badge variant={user.role === "research_manager" ? "accent" : "outline"}>{user.role}</Badge>;
  }
  return (
    <div className="space-y-1">
      <OptionSelect
        aria-label={`Role for ${user.full_name ?? user.email ?? "this user"}`}
        className="w-auto"
        disabled={change.isPending}
        onValueChange={(role) => change.mutate({ userId: user.id, role: role as StaffRole })}
        options={STAFF_ROLES.map((role) => ({ value: role, label: STAFF_ROLE_LABELS[role] }))}
        value={user.role}
      />
      {change.isError ? (
        <p role="alert" className="text-xs text-(--danger-ink)">
          The role did not change. Try again.
        </p>
      ) : null}
    </div>
  );
}
