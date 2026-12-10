import { ChevronsRightIcon, MenuIcon, PanelLeftIcon, PanelRightIcon } from "lucide-react";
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
import { RIGHT_PANEL, useStoredWidth } from "@/shared/components/workspace/panelWidth";
import { PANEL_COLUMN_CLASS, PanelSlotContext } from "@/shared/components/workspace/WorkspacePage";
import { LG_UP, useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { assertNever } from "@/shared/lib/assertNever";
import { Link } from "@/shared/router";

import type { PageFrame } from "../lib/pagesWithPanel";

import { GuestSignIn } from "./GuestSignIn";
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

/** CALM as one letter, for the folded sidebar. */
const homeMark = (
  <Link
    aria-label="CALM home"
    className="flex size-8 items-center justify-center rounded-md bg-[#00477A] text-sm font-extrabold text-white outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring"
    href="/app"
  >
    C
  </Link>
);

/** What CALM is: a research prototype, said once beside its name. */
function ResearchPreview() {
  return (
    <span className="rounded-full border border-sidebar-border px-2 py-0.5 text-[10.5px] font-semibold whitespace-nowrap text-muted-foreground">
      Research preview
    </span>
  );
}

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
    return (
      <>
        <GuestSignIn />
        {userMenu}
      </>
    );
  }
  return <FooterSkeleton />;
}

/**
 * On a phone the sidebar is the menu, opened by a hamburger in the bar above the page; on a wider
 * screen a closed sidebar is a rail that opens itself.
 */
function OpenMenuButton() {
  const { isMobile, toggleSidebar } = useSidebar();
  if (!isMobile) {
    return null;
  }
  return (
    <>
      <Button aria-label="Open menu" className="-ml-1" size="icon-sm" variant="ghost" onClick={toggleSidebar}>
        <MenuIcon />
      </Button>
      <Separator className="mr-2 data-[orientation=vertical]:h-4" orientation="vertical" />
    </>
  );
}

/** The top of the sidebar: CALM and what it is, with the close button; folded, the letter and the way to open it. */
function SidebarTop() {
  const { isMobile, state, toggleSidebar } = useSidebar();
  if (!isMobile && state === "collapsed") {
    return (
      <SidebarHeader className="items-center gap-3">
        {homeMark}
        <Button aria-label="Open sidebar" size="icon-sm" variant="outline" onClick={toggleSidebar}>
          <ChevronsRightIcon />
        </Button>
      </SidebarHeader>
    );
  }
  const canClose = !isMobile;
  return (
    <SidebarHeader className="flex-row items-center gap-1">
      {home}
      <ResearchPreview />
      {canClose && (
        <Button aria-label="Close sidebar" className="ml-auto" size="icon-sm" variant="ghost" onClick={toggleSidebar}>
          <PanelLeftIcon />
        </Button>
      )}
    </SidebarHeader>
  );
}

/** The left of the bar above the page: CALM when signed out, else where the teacher is. */
function TopBarStart({ session }: { session: ShellSession }): ReactElement {
  switch (session) {
    case "loading":
      return (
        <>
          <OpenMenuButton />
          <CrumbsSkeleton />
        </>
      );
    case "signed-in":
      return (
        <>
          <OpenMenuButton />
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
  const [width, onChange] = useStoredWidth(RIGHT_PANEL);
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
    case "own-header":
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
 * The teacher's frame on shadcn's sidebar: CALM, the class's pages and the person in the sidebar,
 * which folds to a rail; where the teacher is in the bar above the page, except on a page that names
 * itself. On a phone the sidebar opens as a sheet; below a wide screen the agent panel does too, so
 * the page keeps its width.
 */
export function TeacherShell({
  session,
  userMenu,
  frame,
  children,
}: {
  children: ReactNode;
  /** "panel": beside the agent panel; "full": fills the frame; "own-header": fills it with no bar above; "padded": a column. */
  frame: PageFrame;
  session: ShellSession;
  userMenu: ReactNode;
}) {
  const besidePage = useMediaQuery(LG_UP);
  const [panelOpen, setPanelOpen] = useState(false);
  const showSidebar = session !== "signed-out";
  const showAgentButton = frame === "panel" && !besidePage;
  const showTopBar = frame !== "own-header" || session === "signed-out";
  const openPanel = () => setPanelOpen(true);
  return (
    <SidebarProvider className="h-svh min-h-0 overflow-hidden">
      {showSidebar && (
        <Sidebar collapsible="icon">
          <SidebarTop />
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
        {showTopBar && (
          <TopBar>
            <TopBarStart session={session} />
            {showAgentButton && (
              <Button className="ml-auto" size="sm" variant="outline" onClick={openPanel}>
                <PanelRightIcon />
                Agent
              </Button>
            )}
          </TopBar>
        )}
        <PageBody besidePage={besidePage} frame={frame} panelOpen={panelOpen} onPanelOpen={setPanelOpen}>
          {children}
        </PageBody>
      </SidebarInset>
    </SidebarProvider>
  );
}
