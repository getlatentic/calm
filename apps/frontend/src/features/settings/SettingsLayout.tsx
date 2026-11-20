import { Outlet } from "react-router";

import { useMyWorkspaces } from "@/features/workspaces/useWorkspaces";
import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { buttonVariants } from "@/shared/components/ui/button";
import { Separator } from "@/shared/components/ui/separator";
import { cn } from "@/shared/lib/utils";
import { Link, usePathname } from "@/shared/router";

import { openLink, settingsGroups } from "./settingsNav";

/** ``/app/settings``: shadcn's settings layout, the pages listed beside the one open. */
export function SettingsLayout() {
  const pathname = usePathname();
  const { data: workspaces } = useMyWorkspaces();
  const groups = settingsGroups(workspaces ?? []);
  const open = openLink(groups, pathname);

  return (
    <main className="flex w-full flex-col gap-6">
      <PageHeader title="Settings" lede="Your account, how CALM works for you, and the workspaces you belong to." />
      <Separator />
      <div className="flex flex-col gap-8 lg:flex-row lg:gap-12">
        <nav aria-label="Settings" className="flex gap-1 overflow-x-auto lg:w-48 lg:shrink-0 lg:flex-col">
          {groups.map((group, index) => (
            <div key={group.heading ?? index} className="flex gap-1 lg:flex-col">
              {group.heading ? (
                <p className="hidden px-3 pt-4 pb-1 text-xs font-medium text-muted-foreground lg:block">{group.heading}</p>
              ) : null}
              {group.links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={link.href === open ? "page" : undefined}
                  className={cn(
                    buttonVariants({ variant: "ghost" }),
                    "justify-start",
                    link.href === open ? "bg-muted hover:bg-muted" : "hover:bg-transparent hover:underline",
                  )}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="min-w-0 flex-1 lg:max-w-2xl">
          <Outlet />
        </div>
      </div>
    </main>
  );
}
