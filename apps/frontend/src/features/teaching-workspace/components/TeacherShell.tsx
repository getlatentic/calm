import { MenuIcon, PanelLeftIcon, PanelRightIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Wordmark } from "@/shared/brand/Wordmark";
import { Button } from "@/shared/components/ui/button";
import { Separator } from "@/shared/components/ui/separator";
import { Sheet, SheetContent, SheetTitle } from "@/shared/components/ui/sheet";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
  SidebarRail,
  useSidebar,
} from "@/shared/components/ui/sidebar";
import { PanelResizer } from "@/shared/components/workspace/PanelResizer";
import { usePanelWidth } from "@/shared/components/workspace/panelWidth";
import { PANEL_COLUMN_CLASS, PanelSlotContext } from "@/shared/components/workspace/WorkspacePage";
import { LG_UP, useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { Link } from "@/shared/router";

import { TeacherCrumbs } from "./TeacherCrumbs";
import { TeacherSidebar } from "./TeacherSidebar";

const home = (
  <Link href="/app" aria-label="CALM home" className="flex h-8 items-center rounded-md px-2 outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring">
    <Wordmark size="sm" />
  </Link>
);

/**
 * The teacher's frame on shadcn's sidebar: CALM, the class's pages and the person in the sidebar;
 * the sidebar's trigger and where the teacher is in the bar above the page. On a phone the sidebar
 * opens as a sheet; below a wide screen the agent panel does too, so the page keeps its width.
 */
export function TeacherShell({
  signedIn,
  userMenu,
  fillsFrame,
  children,
}: {
  signedIn: boolean;
  /** The page carries its own padding and panel, so the frame adds none. */
  fillsFrame: boolean;
  userMenu: ReactNode;
  children: ReactNode;
}) {
  const besidePage = useMediaQuery(LG_UP);
  const [panelOpen, setPanelOpen] = useState(false);
  return (
    <SidebarProvider className="h-svh min-h-0 overflow-hidden">
      {signedIn ? (
        <Sidebar>
          <SidebarHeader>{home}</SidebarHeader>
          <SidebarContent>
            <TeacherSidebar />
          </SidebarContent>
          <SidebarFooter>{userMenu}</SidebarFooter>
          <SidebarRail />
        </Sidebar>
      ) : null}
      <SidebarInset className="min-h-0 overflow-hidden">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-(--line) px-4">
          {signedIn ? (
            <>
              <NavigationTrigger />
              <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
              <TeacherCrumbs />
            </>
          ) : (
            home
          )}
          {fillsFrame && !besidePage ? (
            <Button variant="outline" size="sm" className="ml-auto" onClick={() => setPanelOpen(true)}>
              <PanelRightIcon />
              Agent
            </Button>
          ) : null}
        </header>
        {fillsFrame ? (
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

/** On a phone the sidebar is the menu, opened by a hamburger beside CALM; on a wider screen the panel icon collapses it. */
function NavigationTrigger() {
  const { isMobile, toggleSidebar } = useSidebar();
  return (
    <>
      <Button variant="ghost" size="icon-sm" className="-ml-1" onClick={toggleSidebar} aria-label={isMobile ? "Open menu" : "Toggle sidebar"}>
        {isMobile ? <MenuIcon /> : <PanelLeftIcon />}
      </Button>
      {isMobile ? home : null}
    </>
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
