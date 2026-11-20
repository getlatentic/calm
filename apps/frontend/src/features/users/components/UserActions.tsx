import { MoreHorizontalIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

import { useChangeUserRole } from "../hooks/useUsers";
import { canChangeRole } from "../services/canChangeRole";
import { STAFF_ROLE_LABELS, STAFF_ROLES, type StaffRole, type UserSummary } from "../types";

/** A user's row actions, as shadcn's data tables have them: ⋯ opens a menu to change a staff member's role. */
export function UserActions({ user, currentUserId }: { user: UserSummary; currentUserId: string | null }) {
  const change = useChangeUserRole();
  if (!canChangeRole(user, currentUserId)) return null;
  const name = user.full_name ?? user.email ?? "this user";
  return (
    <div className="flex items-center justify-end gap-2">
      {change.isError ? (
        <span role="alert" className="text-xs text-destructive">
          The role did not change.
        </span>
      ) : null}
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${name}`} disabled={change.isPending} />}>
          <MoreHorizontalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-40">
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Change role</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup
                value={user.role}
                onValueChange={(role) => change.mutate({ userId: user.id, role: role as StaffRole })}
              >
                {STAFF_ROLES.map((role) => (
                  <DropdownMenuRadioItem key={role} value={role}>
                    {STAFF_ROLE_LABELS[role]}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
