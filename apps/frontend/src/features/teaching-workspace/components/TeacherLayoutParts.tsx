import type { ReactNode } from "react";

import { SidebarGroup, SidebarMenu, SidebarMenuItem } from "@/shared/components/ui/sidebar";
import { Skeleton } from "@/shared/components/ui/skeleton";

export function TopBar({ children }: { children: ReactNode }) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4">{children}</header>
  );
}

export function FullPage({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1">{children}</div>;
}

export function ColumnPage({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex h-full w-full max-w-[1200px] flex-col px-6 py-5">{children}</div>
    </div>
  );
}

export function SplitPage({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1">{children}</div>;
}

export function PageSlot({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>;
}

export function FooterSkeleton() {
  return <Skeleton aria-hidden="true" className="m-2 h-8 bg-sidebar-accent" />;
}

export function CrumbsSkeleton() {
  return <Skeleton aria-hidden="true" className="h-4 w-48" />;
}

const LINK_WIDTHS = ["w-24", "w-20", "w-28", "w-16", "w-24", "w-20"];

/** The sidebar's links as bars until the person's role says which links they get, in the sidebar's hover colour so they show on it. */
export function SidebarLoading() {
  return (
    <SidebarGroup aria-hidden="true">
      <SidebarMenu>
        {LINK_WIDTHS.map((width, item) => (
          <SidebarMenuItem key={item} className="flex h-8 items-center px-2">
            <Skeleton className={`h-4 bg-sidebar-accent ${width}`} />
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}
