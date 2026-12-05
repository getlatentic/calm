import { MoreHorizontalIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

import type { UserSummary } from "../types";

import { canChangeRole } from "../services/canChangeRole";
import { userName } from "../services/userView";

/** A user's row actions, as shadcn's data tables have them: ⋯ opens what can be done to the user. */
export function UserActions({
  user,
  currentUserId,
  onChangeRole,
}: {
  currentUserId: null | string;
  onChangeRole: (user: UserSummary) => void;
  user: UserSummary;
}) {
  if (!canChangeRole(user, currentUserId)) {
    return null;
  }
  const label = `Actions for ${userName(user)}`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button aria-label={label} size="icon-sm" variant="ghost" />}>
        <MoreHorizontalIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuItem onClick={() => onChangeRole(user)}>Change role…</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
