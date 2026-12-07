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
import { canGetNewAccessCode } from "../services/canGetNewAccessCode";
import { userName } from "../services/userView";

/** What a row's menu can open: each receives the user of the row. */
export type UserRowActions = {
  onChangeRole: (user: UserSummary) => void;
  onNewAccessCode: (user: UserSummary) => void;
};

/** A user's row actions, as shadcn's data tables have them: ⋯ opens what can be done to the user. */
export function UserActions({
  user,
  currentUserId,
  actions,
}: {
  actions: UserRowActions;
  currentUserId: null | string;
  user: UserSummary;
}) {
  const label = `Actions for ${userName(user)}`;
  const showChangeRole = canChangeRole(user, currentUserId);
  const showNewAccessCode = canGetNewAccessCode(user);
  if (!showChangeRole && !showNewAccessCode) {
    return null;
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button aria-label={label} size="icon-sm" variant="ghost" />}>
        <MoreHorizontalIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        {showChangeRole && <DropdownMenuItem onClick={() => actions.onChangeRole(user)}>Change role…</DropdownMenuItem>}
        {showNewAccessCode && (
          <DropdownMenuItem onClick={() => actions.onNewAccessCode(user)}>New access code…</DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
