import type { ReactNode } from "react";

/**
 * A page whose subject is one list: its heading and filters, then the table taking the rest of
 * the screen and scrolling within, then the pager at the foot of the screen. Inside a frame that
 * already holds the page's ``main``, it is a ``div``.
 */
export function ListPage({
  header,
  toolbar,
  children,
  as: Element = "main",
}: {
  as?: "div" | "main";
  children: ReactNode;
  header: ReactNode;
  toolbar?: ReactNode;
}) {
  const hasToolbar = Boolean(toolbar);
  return (
    <Element className="flex min-h-0 w-full flex-1 flex-col gap-4">
      {header}
      {hasToolbar && <div className="flex shrink-0 flex-wrap items-center gap-3">{toolbar}</div>}
      {children}
    </Element>
  );
}
