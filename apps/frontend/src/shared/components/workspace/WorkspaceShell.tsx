import type { ReactNode } from "react";

/**
 * The app frame for a workspace: a slim top bar, a sidebar of navigation, and the
 * page. The page scrolls on its own so the bar and sidebar stay where they are.
 */
export function WorkspaceShell({
  top,
  sidebar,
  children,
}: {
  top: ReactNode;
  sidebar?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex h-screen flex-col bg-(--bg)">
      <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-(--line) bg-(--surface) px-4">
        {top}
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {sidebar ? (
          <aside className="w-full shrink-0 overflow-y-auto border-b border-(--line) bg-(--sunken) py-3 md:w-[220px] md:border-b-0 md:border-r">
            {sidebar}
          </aside>
        ) : null}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
