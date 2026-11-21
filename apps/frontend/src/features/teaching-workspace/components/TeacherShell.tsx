import { MenuIcon, PanelLeftIcon, PanelRightIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Wordmark } from "@/shared/brand/Wordmark";
import { Button } from "@/shared/components/ui/button";
import { Separator } from "@/shared/components/ui/separator";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Sheet, SheetContent, SheetTitle } from "@/shared/components/ui/sheet";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  useSidebar,
} from "@/shared/components/ui/sidebar";
import { PanelResizer } from "@/shared/components/workspace/PanelResizer";
import { usePanelWidth } from "@/shared/components/workspace/panelWidth";
import { PANEL_COLUMN_CLASS, PanelSlotContext } from "@/shared/components/workspace/WorkspacePage";
import { LG_UP, useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { Link } from "@/shared/router";

import type { PageFrame } from "../lib/pagesWithPanel";
import { TeacherCrumbs } from "./TeacherCrumbs";
import { TeacherSidebar } from "./TeacherSidebar";

const home = (
  <Link href="/app" aria-label="CALM home" className="flex h-8 items-center rounded-md px-2 outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring">
    <Wordmark size="sm" />
  </Link>
);

/** Whether the person is known yet: while their sign-in loads, the frame shows its shape. */
export type ShellSession = "loading" | "signed-in" | "signed-out";

/**
 * The teacher's frame on shadcn's sidebar: CALM, the class's pages and the person in the sidebar;
 * the sidebar's trigger and where the teacher is in the bar above the page. On a phone the sidebar
 * opens as a sheet; below a wide screen the agent panel does too, so the page keeps its width.
 */
export function TeacherShell({
  session,
  userMenu,
  frame,
  children,
}: {
  session: ShellSession;
  /** "panel": the page beside the agent panel; "full": the page fills the frame; "padded": a column. */
  frame: PageFrame;
  userMenu: ReactNode;
  children: ReactNode;
}) {
  const besidePage = useMediaQuery(LG_UP);
  const [panelOpen, setPanelOpen] = useState(false);
  return (
    <SidebarProvider className="h-svh min-h-0 overflow-hidden">
      {session === "signed-out" ? null : (
        <Sidebar>
          <SidebarHeader>{home}</SidebarHeader>
          <SidebarContent>{session === "signed-in" ? <TeacherSidebar /> : <SidebarLoading />}</SidebarContent>
          <SidebarFooter>
            {session === "signed-in" ? userMenu : <Skeleton className="m-2 h-8 bg-sidebar-accent" aria-hidden="true" />}
          </SidebarFooter>
          <SidebarRail />
        </Sidebar>
      )}
      <SidebarInset className="min-h-0 overflow-hidden">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4">
          {session === "signed-out" ? (
            home
          ) : (
            <>
              <NavigationTrigger />
              <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
              {session === "signed-in" ? <TeacherCrumbs /> : <Skeleton className="h-4 w-48" aria-hidden="true" />}
            </>
          )}
          {frame === "panel" && !besidePage ? (
            <Button variant="outline" size="sm" className="ml-auto" onClick={() => setPanelOpen(true)}>
              <PanelRightIcon />
              Agent
            </Button>
          ) : null}
        </header>
        {frame === "full" ? (
          <div className="flex min-h-0 flex-1">{children}</div>
        ) : frame === "panel" ? (
          <FramedPage besidePage={besidePage} panelOpen={panelOpen} onPanelOpen={setPanelOpen}>
            {children}
          </FramedPage>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto flex h-full w-full max-w-[1200px] flex-col px-6 py-5">{children}</div>
          </div>
        )}
      </SidebarInset>
    </SidebarProvider>
  );
}

const LINK_WIDTHS = ["w-24", "w-20", "w-28", "w-16", "w-24", "w-20"];

/** The sidebar's links, as bars until the person's role says which links they get. Our sidebar is
 *  the muted grey, so the bars take the sidebar's hover colour to show on it. */
function SidebarLoading() {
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

/**
 * On a phone the sidebar is the menu, opened by a hamburger, and the bar keeps its width for the
 * page's title; CALM shows in the menu. On a wider screen the panel icon collapses the sidebar.
 */
function NavigationTrigger() {
  const { isMobile, toggleSidebar } = useSidebar();
  return (
    <Button variant="ghost" size="icon-sm" className="-ml-1" onClick={toggleSidebar} aria-label={isMobile ? "Open menu" : "Toggle sidebar"}>
      {isMobile ? <MenuIcon /> : <PanelLeftIcon />}
    </Button>
  );
}

/** A page with the agent panel: beside it on a wide screen, a sheet from the right otherwise. */
function FramedPage({
  besidePage,
  panelOpen,
  onPanelOpen,
  children,
}: {
  besidePage: boolean;
  panelOpen: boolean;
  onPanelOpen: (open: boolean) => void;
  children: ReactNode;
}) {
  const [panelColumn, setPanelColumn] = useState<HTMLElement | null>(null);
  const [panelWidth, setPanelWidth] = usePanelWidth();
  return (
    <PanelSlotContext.Provider value={panelColumn}>
      <div className="flex min-h-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
        {besidePage ? (
          <aside
            ref={setPanelColumn}
            aria-label="Needs you and agent"
            className={PANEL_COLUMN_CLASS}
            style={{ "--panel-width": `${panelWidth}px` } as React.CSSProperties}
          >
            <PanelResizer width={panelWidth} onChange={setPanelWidth} />
          </aside>
        ) : (
          <Sheet open={panelOpen} onOpenChange={onPanelOpen}>
            <SheetContent ref={setPanelColumn} side="right" className="w-[min(380px,90vw)] gap-0 overflow-y-auto p-0 pt-10">
              <SheetTitle className="sr-only">Needs you and agent</SheetTitle>
            </SheetContent>
          </Sheet>
        )}
      </div>
    </PanelSlotContext.Provider>
  );
}
