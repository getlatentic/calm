import { useState, type ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { usePathname } from "@/shared/router";

/**
 * The app frame for a workspace: a slim top bar, a sidebar of navigation, and the
 * page. The page scrolls on its own so the bar and sidebar stay where they are.
 * On a narrow screen the sidebar opens from a Menu button, so the page comes first.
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
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPath, setMenuPath] = useState(pathname);
  if (pathname !== menuPath) {
    setMenuPath(pathname);
    setMenuOpen(false);
  }

  return (
    <div className="relative flex h-screen flex-col overflow-hidden bg-(--bg)">
      <header className="flex h-12 shrink-0 items-center gap-4 border-b border-(--line) bg-(--surface) px-4">
        {top}
        {sidebar ? (
          <Button
            variant="outline"
            size="sm"
            aria-expanded={menuOpen}
            aria-controls="workspace-sidebar"
            onClick={() => setMenuOpen((open) => !open)}
            className="ml-auto rounded-none border-(--line) text-sm font-normal text-(--ink) md:hidden"
          >
            {menuOpen ? "Close" : "Menu"}
          </Button>
        ) : null}
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {sidebar ? (
          <aside
            id="workspace-sidebar"
            className={`${menuOpen ? "flex" : "hidden"} min-h-0 w-full flex-1 flex-col bg-(--sunken) md:flex md:w-[220px] md:flex-none md:shrink-0 md:border-r md:border-(--line)`}
          >
            <div className="relative min-h-0 flex-1 overflow-y-auto py-3">
              {sidebar}
            </div>
            {sidebarFooter ? (
              <div className="shrink-0 border-t border-(--line)">
                {sidebarFooter}
              </div>
            ) : null}
          </aside>
        ) : null}
        <div
          className={`${menuOpen ? "hidden md:flex" : "flex"} relative min-h-0 min-w-0 flex-1 flex-col overflow-y-auto`}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
