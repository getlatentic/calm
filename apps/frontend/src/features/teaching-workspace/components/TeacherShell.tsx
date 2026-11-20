import { PanelRightIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/shared/components/ui/sheet";
import { LG_UP, useMediaQuery } from "@/shared/hooks/useMediaQuery";

import {
  PANEL_COLUMN_CLASS,
  PanelSlotContext,
} from "@/shared/components/workspace/WorkspacePage";
import { PanelResizer } from "@/shared/components/workspace/PanelResizer";
import { usePanelWidth } from "@/shared/components/workspace/panelWidth";
import { WorkspaceShell } from "@/shared/components/workspace/WorkspaceShell";
import { Link } from "@/shared/router";

import { TeacherCrumbs } from "./TeacherCrumbs";
import { TeacherSidebar } from "./TeacherSidebar";
import { Wordmark } from "@/shared/brand/Wordmark";

/** The teacher's frame. The sidebar appears once someone is signed in. */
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
  const [panelColumn, setPanelColumn] = useState<HTMLElement | null>(null);
  const [panelWidth, setPanelWidth] = usePanelWidth();
  // Below a wide screen the panel slides in from the right, so the page keeps the whole width.
  const besidePage = useMediaQuery(LG_UP);
  const [panelOpen, setPanelOpen] = useState(false);
  return (
    <WorkspaceShell
      top={
        <>
          <Link
            href="/app"
            className="shrink-0 whitespace-nowrap font-(family-name:--font-display) text-base font-semibold tracking-[-0.01em] text-(--ink) no-underline hover:opacity-80"
          >
            <Wordmark size="sm" />
          </Link>
          {signedIn ? <TeacherCrumbs /> : null}
          {fillsFrame && !besidePage ? (
            <Button variant="outline" size="sm" className="ml-auto" onClick={() => setPanelOpen(true)}>
              <PanelRightIcon />
              Agent
            </Button>
          ) : null}
        </>
      }
      sidebar={signedIn ? <TeacherSidebar /> : null}
      sidebarFooter={userMenu}
    >
      {fillsFrame ? (
        <PanelSlotContext.Provider value={panelColumn}>
          <div className="flex min-h-0 flex-1 flex-row">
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
              <Sheet open={panelOpen} onOpenChange={setPanelOpen}>
                <SheetContent ref={setPanelColumn} side="right" className="w-[min(380px,90vw)] gap-0 overflow-y-auto p-0 pt-10">
                  <SheetTitle className="sr-only">Needs you and agent</SheetTitle>
                </SheetContent>
              </Sheet>
            )}
          </div>
        </PanelSlotContext.Provider>
      ) : (
        <div className="mx-auto flex min-h-0 w-full max-w-[1200px] flex-1 flex-col px-6 py-5">
          {children}
        </div>
      )}
    </WorkspaceShell>
  );
}
