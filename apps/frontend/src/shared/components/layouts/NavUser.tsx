import { ChevronsUpDownIcon, LogOutIcon, SettingsIcon, UserIcon } from "lucide-react";

import type { AuthMe } from "@/shared/api/auth";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/shared/components/ui/sidebar";
import { useNow } from "@/shared/hooks/useNow";
import { useRouter } from "@/shared/router";

import { accessLeftText } from "./guestAccess";
import { initialsFrom } from "./initials";

/** The line under the name: a guest's made-up address says nothing, so a guest is told the time they have left. */
function subtitleOf(actor: AuthMe, now: number): null | string {
  if (actor.is_guest) {
    return accessLeftText(actor.guest_ends_at, now);
  }
  return actor.full_name ? actor.email : actor.role;
}

function Identity({ actor, name }: { actor: AuthMe; name: string }) {
  const now = useNow();
  const subtitle = subtitleOf(actor, now);
  return (
    <>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-semibold text-white">
        {initialsFrom(actor)}
      </span>
      <span className="grid flex-1 text-left text-sm leading-tight">
        <span className="truncate font-medium">{name}</span>
        <span className="truncate text-xs text-muted-foreground">{subtitle}</span>
      </span>
    </>
  );
}

function AccountActions({ onSignOut, settingsHref }: { onSignOut: () => void; settingsHref: string }) {
  const router = useRouter();
  return (
    <>
      <DropdownMenuItem onClick={() => router.push(`${settingsHref}/account`)}>
        <UserIcon />
        Account
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => router.push(`${settingsHref}/preferences`)}>
        <SettingsIcon />
        Settings
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem onClick={onSignOut}>
        <LogOutIcon />
        Sign out
      </DropdownMenuItem>
    </>
  );
}

/** The signed-in person at the foot of the sidebar, as shadcn's sidebar shows them: their menu opens from it. */
export function NavUser({
  actor,
  onSignOut,
  settingsHref,
}: {
  actor: AuthMe;
  onSignOut: () => void;
  settingsHref: string;
}) {
  const { isMobile } = useSidebar();
  const name = actor.full_name ?? actor.email ?? actor.auth_id;
  const identity = <Identity actor={actor} name={name} />;
  const menuSide = isMobile ? "bottom" : "right";
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                aria-label={`Account menu — ${name}`}
                className="data-popup-open:bg-sidebar-accent"
                size="lg"
              />
            }
          >
            {identity}
            <ChevronsUpDownIcon className="ml-auto size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-56" side={menuSide} sideOffset={4}>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex items-center gap-2 font-normal text-foreground">
                {identity}
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <AccountActions settingsHref={settingsHref} onSignOut={onSignOut} />
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
