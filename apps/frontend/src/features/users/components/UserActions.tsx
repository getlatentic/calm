import { MoreHorizontalIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";

import { canChangeRole } from "../services/canChangeRole";
import type { UserSummary } from "../types";

/** A user's row actions, as shadcn's data tables have them: ⋯ opens what can be done to the user. */
export function UserActions({
  user,
  currentUserId,
  onChangeRole,
}: {
  user: UserSummary;
  currentUserId: string | null;
  onChangeRole: (user: UserSummary) => void;
}) {
  if (!canChangeRole(user, currentUserId)) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${user.full_name ?? user.email ?? "this user"}`} />}>
        <MoreHorizontalIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuItem onClick={() => onChangeRole(user)}>Change role…</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
