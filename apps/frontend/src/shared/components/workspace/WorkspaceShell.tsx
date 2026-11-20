import { PanelLeftIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/shared/components/ui/sheet";
import { MD_UP, useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePathname } from "@/shared/router";

/**
 * The app frame for a workspace: a slim top bar, a sidebar of navigation, and the page. The page
 * scrolls on its own so the bar and sidebar stay where they are. On a narrow screen the sidebar
 * slides in from the left, from a button at the start of the bar, as shadcn's sidebar does.
 */
export function WorkspaceShell({
  top,
  sidebar,
  sidebarFooter,
  children,
}: {
  top: ReactNode;
  sidebar?: ReactNode;
  /** Stays at the foot of the sidebar however long the navigation is. */
  sidebarFooter?: ReactNode;
  children: ReactNode;
}) {
  const wide = useMediaQuery(MD_UP);
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPath, setMenuPath] = useState(pathname);
  if (pathname !== menuPath) {
    setMenuPath(pathname);
    setMenuOpen(false);
  }
  const navigation = sidebar ? <Navigation sidebar={sidebar} footer={sidebarFooter} /> : null;

  return (
    <div className="relative flex h-screen flex-col overflow-hidden bg-(--bg)">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-(--line) bg-(--surface) px-4">
        {navigation && !wide ? (
          <Button variant="ghost" size="icon-sm" aria-label="Open navigation" onClick={() => setMenuOpen(true)}>
            <PanelLeftIcon />
          </Button>
        ) : null}
        {top}
      </header>
      <div className="flex min-h-0 flex-1">
        {navigation && wide ? (
          <aside className="flex w-[220px] shrink-0 flex-col border-r border-(--line) bg-(--sunken)">{navigation}</aside>
        ) : null}
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">{children}</div>
      </div>
      {navigation && !wide ? (
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetContent side="left" className="w-[260px] gap-0 bg-(--sunken) p-0">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            {navigation}
          </SheetContent>
        </Sheet>
      ) : null}
    </div>
  );
}

function Navigation({ sidebar, footer }: { sidebar: ReactNode; footer?: ReactNode }) {
  return (
    <nav aria-label="Workspace" className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-0 flex-1 overflow-y-auto py-3">{sidebar}</div>
      {footer ? <div className="shrink-0 border-t border-(--line)">{footer}</div> : null}
    </nav>
  );
}
