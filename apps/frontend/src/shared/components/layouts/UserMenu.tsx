import { SettingsIcon } from "lucide-react";

import type { AuthMe } from "@/shared/api/auth";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { Link } from "@/shared/router";

type UserMenuProps = {
  actor: AuthMe;
  onSignOut: () => void;
  /** `avatar` is the initials alone, opening downward. `row` is a sidebar row of avatar and name, opening upward. */
  variant?: "avatar" | "row";
  /** Where the settings gear beside a row goes; no gear without it. */
  settingsHref?: string;
};

/** First letter of each word in the source name, max two, uppercased. */
function initialsFrom(actor: AuthMe): string {
  const source = actor.full_name ?? actor.email ?? actor.auth_id;
  const letters = source
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((segment) => segment[0]?.toUpperCase() ?? "")
    .join("");
  return letters || "?";
}

/**
 * Account menu: the actor's initials, opened to show their name, email, role and Sign out.
 * It keeps the header's space for navigation instead of spelling the identity inline.
 */
export function UserMenu({
  actor,
  onSignOut,
  variant = "avatar",
  settingsHref,
}: UserMenuProps) {
  const initials = initialsFrom(actor);
  const displayName = actor.full_name ?? actor.email ?? actor.auth_id;
  const subline = actor.full_name ? actor.email : null;

  const asRow = variant === "row";
  return (
    <DropdownMenu>
      <div className={asRow ? "flex w-full items-center" : undefined}>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              aria-label={`Account menu — ${displayName}`}
              className={
                asRow
                  ? "h-auto min-w-0 flex-1 justify-start gap-3 rounded-none px-4 py-3 text-left text-sm font-semibold text-ink hover:bg-line aria-expanded:bg-line"
                  : "size-9 rounded-none border-line-2 bg-surface p-0 text-xs font-semibold tracking-[0.06em] text-ink-2 uppercase hover:border-accent hover:bg-surface hover:text-ink aria-expanded:border-accent aria-expanded:bg-surface aria-expanded:text-accent"
              }
            />
          }
        >
          {asRow ? (
            <>
              <span className="flex size-8 shrink-0 items-center justify-center bg-(--ink) text-[11px] font-semibold uppercase text-white">
                {initials}
              </span>
              <span className="flex-1 truncate">{displayName}</span>
              {settingsHref ? null : (
                <span aria-hidden="true" className="text-(--ink-2)">
                  ···
                </span>
              )}
            </>
          ) : (
            initials
          )}
        </DropdownMenuTrigger>
        {asRow && settingsHref ? (
          <Link
            href={settingsHref}
            aria-label="Settings"
            className="flex shrink-0 items-center px-4 py-3 text-(--ink-2) hover:bg-(--line) hover:text-(--ink)"
          >
            <SettingsIcon aria-hidden="true" className="size-5" strokeWidth={1.6} />
          </Link>
        ) : null}
      </div>
      <DropdownMenuContent
        side={asRow ? "top" : "bottom"}
        align={asRow ? "start" : "end"}
        className="w-72 p-0"
      >
        <div className="space-y-1.5 border-b border-line p-4">
          <p className="text-sm font-semibold text-ink" title={displayName}>
            {displayName}
          </p>
          {subline ? (
            <p className="truncate text-xs text-ink-2" title={subline}>
              {subline}
            </p>
          ) : null}
          <Badge variant="outline" className="px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase">
            {actor.role}
          </Badge>
        </div>
        <DropdownMenuItem onClick={onSignOut} className="m-1 p-2.5">
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
