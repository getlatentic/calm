import { LogOutIcon } from "lucide-react";

import type { AuthMe } from "@/shared/api/auth";

import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

import { initialsFrom } from "./initials";

type UserMenuProps = {
  actor: AuthMe;
  onSignOut: () => void;
};

/**
 * Account menu: the actor's initials, opened to show their name, email, role and Sign out.
 * It keeps the header's space for navigation instead of spelling the identity inline.
 */
export function UserMenu({ actor, onSignOut }: UserMenuProps) {
  const initials = initialsFrom(actor);
  const displayName = actor.full_name ?? actor.email ?? actor.auth_id;
  const subline = actor.full_name ? actor.email : null;
  const hasSubline = Boolean(subline);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button aria-label={`Account menu — ${displayName}`} className="rounded-full" size="icon" variant="ghost" />
        }
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-white">
          {initials}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56" side="bottom">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5 font-normal">
            <span className="truncate text-sm font-medium text-foreground">{displayName}</span>
            {hasSubline && <span className="truncate text-xs text-muted-foreground">{subline}</span>}
            <Badge className="mt-1" variant="outline">
              {actor.role}
            </Badge>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onSignOut}>
          <LogOutIcon />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
