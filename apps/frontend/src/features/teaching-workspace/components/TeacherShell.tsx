import { MenuIcon, PanelLeftIcon, PanelRightIcon } from "lucide-react";
import { type ReactElement, type ReactNode, useState } from "react";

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
import { assertNever } from "@/shared/lib/assertNever";
import { Link } from "@/shared/router";

import type { PageFrame } from "../lib/pagesWithPanel";

import { GuestNotice } from "./GuestNotice";
import { TeacherCrumbs } from "./TeacherCrumbs";
import {
  ColumnPage,
  CrumbsSkeleton,
  FooterSkeleton,
  FullPage,
  PageSlot,
  SidebarLoading,
  SplitPage,
  TopBar,
} from "./TeacherLayoutParts";
import { TeacherSidebar } from "./TeacherSidebar";

const home = (
  <Link
    aria-label="CALM home"
    className="flex h-8 items-center rounded-md px-2 outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring"
    href="/app"
  >
    <Wordmark size="sm" />
  </Link>
);

/** Whether the person is known yet: while their sign-in loads, the frame shows its shape. */
export type ShellSession = "loading" | "signed-in" | "signed-out";

function SidebarBody({ session }: { session: ShellSession }) {
  if (session === "signed-in") {
    return <TeacherSidebar />;
  }
  return <SidebarLoading />;
}

function SidebarFooterBody({ session, userMenu }: { session: ShellSession; userMenu: ReactNode }) {
  if (session === "signed-in") {
    return <>{userMenu}</>;
  }
  return <FooterSkeleton />;
}

/**
 * On a phone the sidebar is the menu, opened by a hamburger, and the bar keeps its width for the
 * page's title; CALM shows in the menu. On a wider screen the panel icon collapses the sidebar.
 */
function NavigationTrigger() {
  const { isMobile, toggleSidebar } = useSidebar();
  const label = isMobile ? "Open menu" : "Toggle sidebar";
  const Icon = isMobile ? MenuIcon : PanelLeftIcon;
  return (
    <Button aria-label={label} className="-ml-1" size="icon-sm" variant="ghost" onClick={toggleSidebar}>
      <Icon />
    </Button>
  );
}

/** The left of the bar above the page: CALM when signed out, else the menu trigger and where the teacher is. */
function TopBarStart({ session }: { session: ShellSession }): ReactElement {
  switch (session) {
    case "loading":
      return (
        <>
          <NavigationTrigger />
          <Separator className="mr-2 data-[orientation=vertical]:h-4" orientation="vertical" />
          <CrumbsSkeleton />
        </>
      );
    case "signed-in":
      return (
        <>
          <NavigationTrigger />
          <Separator className="mr-2 data-[orientation=vertical]:h-4" orientation="vertical" />
          <TeacherCrumbs />
        </>
      );
    case "signed-out":
      return home;
    default:
      return assertNever(session);
  }
}

type AgentPanelProps = {
  besidePage: boolean;
  onPanelOpen: (open: boolean) => void;
  panelOpen: boolean;
  /** The width of the panel beside the page, and how dragging its edge changes it. */
  resize: { onChange: (width: number) => void; width: number };
  setPanelColumn: (element: HTMLElement | null) => void;
};

function AgentPanel({ besidePage, panelOpen, onPanelOpen, setPanelColumn, resize }: AgentPanelProps) {
  if (besidePage) {
    return (
      <aside
        ref={setPanelColumn}
        aria-label="Needs you and agent"
        className={PANEL_COLUMN_CLASS}
        style={{ "--panel-width": `${resize.width}px` } as React.CSSProperties}
      >
        <PanelResizer {...resize} />
      </aside>
    );
  }
  return (
    <Sheet open={panelOpen} onOpenChange={onPanelOpen}>
      <SheetContent ref={setPanelColumn} className="w-[min(380px,90vw)] gap-0 overflow-y-auto p-0 pt-10" side="right">
        <SheetTitle className="sr-only">Needs you and agent</SheetTitle>
      </SheetContent>
    </Sheet>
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
  children: ReactNode;
  onPanelOpen: (open: boolean) => void;
  panelOpen: boolean;
}) {
  const [panelColumn, setPanelColumn] = useState<HTMLElement | null>(null);
  const [width, onChange] = usePanelWidth();
  return (
    <PanelSlotContext.Provider value={panelColumn}>
      <SplitPage>
        <PageSlot>{children}</PageSlot>
        <AgentPanel
          besidePage={besidePage}
          panelOpen={panelOpen}
          resize={{ width, onChange }}
          setPanelColumn={setPanelColumn}
          onPanelOpen={onPanelOpen}
        />
      </SplitPage>
    </PanelSlotContext.Provider>
  );
}

function PageBody({
  frame,
  besidePage,
  panelOpen,
  onPanelOpen,
  children,
}: {
  besidePage: boolean;
  children: ReactNode;
  frame: PageFrame;
  onPanelOpen: (open: boolean) => void;
  panelOpen: boolean;
}): ReactElement {
  switch (frame) {
    case "full":
      return <FullPage>{children}</FullPage>;
    case "padded":
      return <ColumnPage>{children}</ColumnPage>;
    case "panel":
      return (
        <FramedPage besidePage={besidePage} panelOpen={panelOpen} onPanelOpen={onPanelOpen}>
          {children}
        </FramedPage>
      );
    default:
      return assertNever(frame);
  }
}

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
  children: ReactNode;
  /** "panel": the page beside the agent panel; "full": the page fills the frame; "padded": a column. */
  frame: PageFrame;
  session: ShellSession;
  userMenu: ReactNode;
}) {
  const besidePage = useMediaQuery(LG_UP);
  const [panelOpen, setPanelOpen] = useState(false);
  const showSidebar = session !== "signed-out";
  const showAgentButton = frame === "panel" && !besidePage;
  const openPanel = () => setPanelOpen(true);
  return (
    <SidebarProvider className="h-svh min-h-0 overflow-hidden">
      {showSidebar && (
        <Sidebar>
          <SidebarHeader>{home}</SidebarHeader>
          <SidebarContent>
            <SidebarBody session={session} />
          </SidebarContent>
          <SidebarFooter>
            <SidebarFooterBody session={session} userMenu={userMenu} />
          </SidebarFooter>
          <SidebarRail />
        </Sidebar>
      )}
      <SidebarInset className="min-h-0 overflow-hidden">
        <TopBar>
          <TopBarStart session={session} />
          <GuestNotice />
          {showAgentButton && (
            <Button className="ml-auto" size="sm" variant="outline" onClick={openPanel}>
              <PanelRightIcon />
              Agent
            </Button>
          )}
        </TopBar>
        <PageBody besidePage={besidePage} frame={frame} panelOpen={panelOpen} onPanelOpen={setPanelOpen}>
          {children}
        </PageBody>
      </SidebarInset>
    </SidebarProvider>
  );
}
